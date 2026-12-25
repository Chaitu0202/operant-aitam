// Co-Operant's voice. Operant sends 47 bits for every 22.5 ms of speech, one
// per touch: how loud, what pitch, and ten values for the shape of the mouth.
// This rebuilds the sound from them and streams it to the speaker. Pauses and
// the words to show travel in the same stream, so they stay in step.
// The layout is described in gotchi-voice.cjs.
#ifndef COOPERANT_VOICE_HPP
#define COOPERANT_VOICE_HPP

#include <stdint.h>

#include "sdk/application.hpp"
#include "sdk/fixed_string.hpp"
#include "voice_tables.hpp"

class Voice final {
   public:
    using Text = micropixel::FixedString<97U>;

    // Voice touches are the only ones whose ID starts with a 1 bit.
    static constexpr uint32_t kMarker = 0x80000000U;

    // Takes one touch. Begin and stop act at once; the rest waits its turn.
    void Receive(uint32_t id, uint32_t position) {
        if (Loudness(id) == 0U && Type(id) == 3U) {
            Stop();
            active_ = (position & 0xFFU) != 0U;
            return;
        }
        if (!active_ || write_ - read_ == kRing) {
            return;
        }
        ids_[write_ % kRing] = id;
        positions_[write_ % kRing] = static_cast<uint16_t>(position);
        ++write_;
        waiting_ = 0U;
        ended_ = ended_ || (Loudness(id) == 0U && Type(id) == 2U);
    }

    // Called every tick. Returns true once, when the last word has been heard.
    bool Tick(const micropixel::Audio& audio) {
        if (!active_) {
            return false;
        }
        // Collect about half a second first, so the sound doesn't break up.
        if (!stream_.valid()) {
            if (!ended_ && write_ - read_ < 22U) {
                return ++waiting_ > kGiveUp && Finish();
            }
            auto opened = audio.OpenPcmStream({.sample_rate = 8000U,
                                               .channels = 1U,
                                               .capacity_frames = kCapacity,
                                               .low_water_frames = 0U,
                                               .volume_per_mille = 1000U});
            if (!opened.has_value()) {
                return Finish();
            }
            stream_ = static_cast<micropixel::PcmStream&&>(opened.value());
        }
        while (ready_ != kFrame || Next()) {
            const auto wrote = stream_.Write(block_ + ready_, kFrame - ready_);
            if (!wrote.has_value()) {
                return Finish();
            }
            ready_ += wrote.value();
            if (ready_ != kFrame) {
                return false;  // the speaker has enough for now
            }
        }
        if (done_) {
            return ++drain_ > kCapacity / 320U + 1U && Finish();
        }
        return ++waiting_ > kGiveUp && Finish();
    }

    void Stop() {
        if (stream_.valid()) {
            (void)stream_.Close();
            stream_.Reset();
        }
        read_ = write_ = 0U;
        ready_ = kFrame;
        active_ = ended_ = done_ = fresh_ = false;
        waiting_ = drain_ = silence_ = frames_ = 0U;
        phase_ = last_ = 0.0F;
        started_ = false;
        for (float& value : state_) {
            value = 0.0F;
        }
        for (uint8_t& level : levels_) {
            level = 0U;
        }
    }

    [[nodiscard]] bool active() const { return active_; }
    [[nodiscard]] bool audible() const { return stream_.valid(); }

    // How loud it is right now, 0..31. The speaker runs a little behind.
    [[nodiscard]] int32_t level() const { return levels_[(frames_ + 32U - kCapacity / kFrame) % 32U]; }

    // New words to show, if any.
    [[nodiscard]] const char* TakeWords() {
        if (!fresh_) {
            return nullptr;
        }
        fresh_ = false;
        return words_.c_str();
    }

   private:
    static constexpr uint32_t kRing = 4096U;
    static constexpr uint32_t kFrame = 180U;
    static constexpr uint32_t kCapacity = 2400U;
    static constexpr uint32_t kGiveUp = 100U;  // ticks without anything arriving

    static constexpr uint32_t Loudness(uint32_t id) { return (id >> 26U) & 31U; }
    static constexpr uint32_t Type(uint32_t id) { return (id >> 23U) & 7U; }

    bool Finish() {
        Stop();
        return true;
    }

    // Prepares the next 22.5 ms in block_. False when nothing has arrived.
    bool Next() {
        while (silence_ == 0U) {
            if (done_ || read_ == write_) {
                return false;
            }
            const uint32_t id = ids_[read_ % kRing];
            const uint32_t position = positions_[read_ % kRing];
            ++read_;
            const uint32_t loudness = Loudness(id);
            if (loudness != 0U) {
                Speak(loudness, (id >> 20U) & 63U, (static_cast<uint64_t>(id & 0xFFFFFU) << 16U) | position);
                return true;
            }
            if (Type(id) == 0U) {
                silence_ = position & 0xFFU;
            } else if (Type(id) == 1U) {
                Words((static_cast<uint64_t>(id & 0x7FFFFFU) << 16U) | position);
            } else if (Type(id) == 2U) {
                done_ = true;
            }
        }
        --silence_;
        for (int16_t& sample : block_) {
            sample = 0;
        }
        started_ = false;
        Count(0U);
        return true;
    }

    void Count(uint32_t loudness) {
        levels_[++frames_ % 32U] = static_cast<uint8_t>(loudness);
        ready_ = 0U;
    }

    void Words(uint64_t bits) {
        if (((bits >> 36U) & 1U) != 0U) {
            words_.Clear();
        }
        for (uint32_t i = 0U; i < 5U; ++i) {
            const char letter[2]{static_cast<char>((bits >> (28U - i * 7U)) & 127U), '\0'};
            if (letter[0] != '\0') {
                words_.Append(letter);
            }
        }
        fresh_ = fresh_ || ((bits >> 35U) & 1U) != 0U;
    }

    float Noise() {
        float sum = 0.0F;
        for (uint32_t i = 0U; i < 3U; ++i) {
            seed_ = seed_ * 1103515245U + 12345U;
            sum += static_cast<float>(seed_ >> 16U) / 32768.0F - 1.0F;
        }
        return sum;
    }

    void Speak(uint32_t loudness, uint32_t pitch, uint64_t shape) {
        const float gain = kLoudness[loudness];
        const float lag = kPitch[pitch];
        float filter[10];
        uint32_t at = 36U;
        for (uint32_t i = 0U; i < 10U; ++i) {
            at -= kBits[i];
            filter[i] = kFilter[i][(shape >> at) & ((1U << kBits[i]) - 1U)];
        }
        if (!started_) {
            started_ = true;
            old_gain_ = gain;
            old_lag_ = lag;
            for (uint32_t i = 0U; i < 10U; ++i) {
                old_filter_[i] = filter[i];
            }
        }
        uint32_t out = 0U;
        for (uint32_t part = 1U; part <= 4U; ++part) {
            const float share = static_cast<float>(part) / 4.0F;
            const float level = old_gain_ + (gain - old_gain_) * share;
            const float period = old_lag_ > 0.0F && lag > 0.0F ? old_lag_ + (lag - old_lag_) * share : lag;
            const float pulse = __builtin_sqrtf(period);
            float a[10]{};
            for (uint32_t i = 0U; i < 10U; ++i) {
                const float k = old_filter_[i] + (filter[i] - old_filter_[i]) * share;
                float next[10];
                for (uint32_t j = 0U; j < i; ++j) {
                    next[j] = a[j] - k * a[i - 1U - j];
                }
                for (uint32_t j = 0U; j < i; ++j) {
                    a[j] = next[j];
                }
                a[i] = k;
            }
            for (uint32_t n = 0U; n < kFrame / 4U; ++n) {
                float push = Noise();
                if (period > 0.0F) {
                    push *= 0.18F;
                    phase_ += 1.0F;
                    if (phase_ >= period) {
                        phase_ -= period;
                        push += pulse;
                    }
                }
                float sample = push * level;
                for (uint32_t i = 0U; i < 10U; ++i) {
                    sample += a[i] * state_[i];
                }
                for (uint32_t i = 9U; i > 0U; --i) {
                    state_[i] = state_[i - 1U];
                }
                state_[0] = sample;
                last_ = sample + 0.94F * last_;
                const float loud = last_ > 1.0F ? 1.0F : last_ < -1.0F ? -1.0F : last_;
                block_[out++] = static_cast<int16_t>(loud * 32000.0F);
            }
        }
        old_gain_ = gain;
        old_lag_ = lag;
        for (uint32_t i = 0U; i < 10U; ++i) {
            old_filter_[i] = filter[i];
        }
        Count(loudness);
    }

    micropixel::PcmStream stream_;
    // Too big for the stack. There is only ever one voice.
    static inline uint32_t ids_[kRing];
    static inline uint16_t positions_[kRing];
    uint32_t read_{}, write_{}, waiting_{}, drain_{}, silence_{}, frames_{}, seed_{1U};
    uint32_t ready_{kFrame};
    bool active_{}, ended_{}, done_{}, fresh_{}, started_{};
    float phase_{}, last_{}, old_gain_{}, old_lag_{};
    float old_filter_[10]{};
    float state_[10]{};
    int16_t block_[kFrame]{};
    uint8_t levels_[32]{};
    Text words_;
};

#endif
