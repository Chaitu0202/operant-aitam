// Co-Operant on the Gotchi: a face that listens, thinks and speaks along with
// Operant. Operant starts the app once, then sends live signals over USB as
// touches with a marker ID that a finger never gets. Its voice arrives the
// same way (see voice.hpp). Taps go back
// through the app log, which Operant reads.
#include <stdint.h>

#include "sdk/application.hpp"
#include "sdk/fixed_string.hpp"
#include "sdk/ui/text_button.hpp"
#include "voice.hpp"

namespace {

using micropixel::Color;
using micropixel::Rect;
using micropixel::SystemFont;
using Text = micropixel::FixedString<97U>;

constexpr uint32_t kTickMs = 40U;
constexpr uint32_t kSignal = 913U;                  // marker touch ID
constexpr uint32_t kSilence = 40000U / kTickMs;     // Operant checks in every 10 s
constexpr uint32_t kBars = 5U;

enum State : int32_t { kSleep, kIdle, kListen, kThink, kSpeak, kHappy, kWork, kSmile, kWorry, kStates };

struct Palette final {
    Color ground, panel, paper, muted, left, right, accent, ink;
};
// Studio North: the magenta and violet bars of its logo on black.
constexpr Palette kStudio{Color::Rgb(14U, 14U, 18U),    Color::Rgb(41U, 38U, 51U),    Color::Rgb(248U, 246U, 252U),
                         Color::Rgb(176U, 170U, 190U), Color::Rgb(240U, 48U, 150U),  Color::Rgb(139U, 70U, 255U),
                         Color::Rgb(212U, 31U, 127U),  Color::Rgb(255U, 255U, 255U)};
constexpr Palette kOperant{Color::Rgb(10U, 46U, 35U),    Color::Rgb(27U, 77U, 60U),   Color::Rgb(244U, 247U, 241U),
                           Color::Rgb(168U, 196U, 181U), Color::Rgb(67U, 214U, 166U), Color::Rgb(67U, 214U, 166U),
                           Color::Rgb(242U, 200U, 104U), Color::Rgb(12U, 40U, 30U)};

bool Same(const char* a, const char* b) {
    if (a == nullptr || b == nullptr) {
        return false;
    }
    while (*a != '\0' && *a == *b) {
        ++a;
        ++b;
    }
    return *a == *b;
}

int32_t Number(const char* text) {
    int32_t value = 0;
    while (text != nullptr && *text >= '0' && *text <= '9' && value < 1000) {
        value = value * 10 + (*text++ - '0');
    }
    return value;
}

uint32_t Width(const micropixel::Renderer& renderer, const char* text) {
    auto size = renderer.MeasureText(text, SystemFont::kSmall);
    return size.has_value() ? size.value().width : 0U;
}

// Breaks text into two lines that fit, ending in "..." when it is too long.
void Wrap(const micropixel::Renderer& renderer, const char* text, uint32_t width, Text (&lines)[2]) {
    uint32_t line = 0U;
    lines[0].Clear();
    lines[1].Clear();
    while (*text != '\0') {
        Text word;
        while (*text == ' ') {
            ++text;
        }
        while (*text != '\0' && *text != ' ') {
            const char letter[2]{*text++, '\0'};
            if (letter[0] > ' ' && letter[0] <= '~') {
                word.Append(letter);
            }
        }
        if (word.empty()) {
            continue;
        }
        Text next = lines[line];
        if (!next.empty()) {
            next.Append(" ");
        }
        next.Append(word.c_str());
        if (Width(renderer, next.c_str()) <= width || lines[line].empty()) {
            lines[line] = next;
            continue;
        }
        if (line == 0U) {
            line = 1U;
            lines[1] = word;
            continue;
        }
        Text shortened = lines[1];
        shortened.Append("...");
        while (Width(renderer, shortened.c_str()) > width && lines[1].size() > 1U) {
            Text cut;
            for (uint32_t i = 0U; i + 1U < lines[1].size(); ++i) {
                const char letter[2]{lines[1].c_str()[i], '\0'};
                cut.Append(letter);
            }
            lines[1] = cut;
            shortened = cut;
            shortened.Append("...");
        }
        lines[1] = shortened;
        return;
    }
}

// 0..100..0 over `period` ticks.
int32_t Swing(uint32_t tick, uint32_t period) {
    const uint32_t at = (tick % period) * 200U / period;
    return static_cast<int32_t>(at < 100U ? at : 200U - at);
}

// Moves a third of the way to the target, and always arrives.
int32_t Ease(int32_t from, int32_t to) {
    const int32_t gap = to - from;
    return gap / 3 != 0 ? from + gap / 3 : to;
}

}  // namespace

int main() {
    micropixel::Application app;
    const micropixel::Renderer renderer = app.renderer();
    const micropixel::LaunchArguments args = app.launch_arguments();
    const micropixel::Audio audio = app.audio();
    const bool sound = audio.info().has_value();

    const Palette& color = Same(args.FindValue("--brand"), "studio") ? kStudio : kOperant;
    const char* name = args.FindValue("--name");
    bool linked = args.FindValue("--mode") != nullptr;
    bool working = Same(args.FindValue("--mode"), "cooperant");
    int32_t waiting = Number(args.FindValue("--waiting"));
    int32_t state = working ? kIdle : kSleep;
    Text status;
    status.Append(!linked ? "Open Operant on your laptop and press Connect." : args.FindValue("--line"));

    // The canvas is larger than the panel, so sizes below are panel pixels
    // converted by Px(). The system swipe bar covers the bottom edge.
    const micropixel::RendererInfo display = renderer.info();
    const Rect safe = display.safe_area();
    const int32_t scale = static_cast<int32_t>(display.width()) / static_cast<int32_t>(display.physical_width());
    auto Px = [&](int32_t pixels) {
        return pixels * static_cast<int32_t>(display.width()) / static_cast<int32_t>(display.physical_width());
    };
    const int32_t margin = Px(12);
    const int32_t centre = safe.x + safe.width / 2;
    const int32_t line_height = static_cast<int32_t>(renderer.MeasureText("Ag", SystemFont::kSmall).value().height);
    const int32_t button_height = Px(42);
    const int32_t button_top = safe.y + safe.height - Px(18) - button_height;
    const int32_t button_width = (safe.width - margin * 3) / 2;
    const int32_t status_top = button_top - Px(8) - line_height * 2;
    const int32_t title_top = safe.y + Px(8);
    const int32_t mouth_centre = status_top - Px(15);
    const int32_t eye_centre = (title_top + line_height + mouth_centre - Px(8)) / 2;

    auto scene = renderer.CreateScene(color.ground).value();
    (void)scene
        .CreateLabel({centre, title_top}, name != nullptr && name[0] != '\0' ? name : "Co-Operant", color.muted,
                     SystemFont::kSmall, true)
        .value();

    struct Shape final {
        int32_t x, y, width, height;
    };
    // Both eyes start as the two bars of the logo and open from there.
    Shape eyes[2]{{centre - Px(12), eye_centre, Px(12), Px(54)}, {centre + Px(12), eye_centre, Px(12), Px(54)}};
    auto Box = [](const Shape& s) { return Rect{s.x - s.width / 2, s.y - s.height / 2, s.width, s.height}; };
    micropixel::RoundedRectNode eye_nodes[2]{
        scene.CreateRoundedRect(Box(eyes[0]), {.fill = color.left, .radius = static_cast<uint32_t>(Px(4))}).value(),
        scene.CreateRoundedRect(Box(eyes[1]), {.fill = color.right, .radius = static_cast<uint32_t>(Px(4))}).value()};
    // Covers in the background colour shape the eyes: from below for a smile, from above for worry.
    micropixel::RoundedRectNode lids[2]{
        scene.CreateRoundedRect({centre, eye_centre, Px(8), Px(8)}, {.fill = color.ground, .radius = 0U}).value(),
        scene.CreateRoundedRect({centre, eye_centre, Px(8), Px(8)}, {.fill = color.ground, .radius = 0U}).value()};
    lids[0].SetVisible(false);
    lids[1].SetVisible(false);
    int32_t lid = 0;
    int32_t curve = 0;  // above 0 the mouth smiles, below 0 it droops
    int32_t bars[kBars]{};
    micropixel::RoundedRectNode bar_nodes[kBars];
    for (uint32_t i = 0U; i < kBars; ++i) {
        const Color mix = Color::Mix(color.right, color.left, static_cast<uint8_t>(i * 255U / (kBars - 1U)));
        bar_nodes[i] = scene
                           .CreateRoundedRect({centre + Px(static_cast<int32_t>(i) * 13 - 26) - Px(3), mouth_centre, Px(6), Px(6)},
                                              {.fill = mix, .radius = static_cast<uint32_t>(Px(3))})
                           .value();
        bar_nodes[i].SetVisible(false);
    }

    micropixel::LabelNode labels[2]{
        scene.CreateLabel({centre, status_top}, "-", color.paper, SystemFont::kSmall, true).value(),
        scene.CreateLabel({centre, status_top + line_height}, "-", color.paper, SystemFont::kSmall, true).value()};
    auto Say = [&](const char* text) {
        Text lines[2];
        Wrap(renderer, text, static_cast<uint32_t>(safe.width - margin * 2), lines);
        for (uint32_t i = 0U; i < 2U; ++i) {
            labels[i].SetVisible(!lines[i].empty());
            if (!lines[i].empty()) {
                labels[i].SetText(lines[i].c_str());
            }
        }
    };
    Say(status.c_str());

    const uint32_t corner = static_cast<uint32_t>(Px(10));
    auto ModeText = [&] { return working ? "Use Owner" : "Use Co-Operant"; };
    auto ReviewText = [&] {
        Text text;
        text.Append(waiting == 0 ? "Approvals" : "Review ");
        if (waiting != 0) {
            text.AppendUint(static_cast<uint64_t>(waiting));
        }
        return text;
    };
    auto ReviewStyle = [&] {
        return micropixel::ui::TextButtonStyle{.background = waiting != 0 ? color.accent : color.panel,
                                               .text = waiting != 0 ? color.ink : color.paper,
                                               .font = SystemFont::kSmall,
                                               .corner_radius = corner};
    };
    auto mode_button = scene.CreateTextButton(
        {.bounds = {safe.x + margin, button_top, button_width, button_height},
         .text = ModeText(),
         .style = {.background = color.panel, .text = color.paper, .font = SystemFont::kSmall, .corner_radius = corner}});
    auto review_button =
        scene.CreateTextButton({.bounds = {safe.x + margin * 2 + button_width, button_top, button_width, button_height},
                                .text = ReviewText().c_str(),
                                .style = ReviewStyle()});

    Voice voice;
    bool dirty = true;
    uint32_t tick = 0U;
    uint32_t quiet = 0U;     // ticks since Operant last signalled
    uint32_t asked = 0U;     // ticks left for Operant to answer a tap
    uint32_t restore = 0U;   // ticks until the status line comes back
    uint32_t delight = 0U;   // ticks of happy eyes after a touch
    int32_t look_x = 0;
    int32_t look_y = 0;
    bool finger = false;
    bool on_face = false;

    struct Note final {
        uint32_t at, pitch;
    };
    Note notes[3]{};
    auto Chime = [&](uint32_t a, uint32_t b, uint32_t c) {
        notes[0] = {tick, a};
        notes[1] = {tick + 3U, b};
        notes[2] = {tick + 6U, c};
    };
    auto Enter = [&](int32_t next) {
        if (next == state || next < 0 || next >= kStates) {
            return;
        }
        if (next == kListen) {
            Chime(660U, 880U, 0U);
        } else if (state == kSleep) {
            Chime(523U, 659U, 784U);
        } else if (next == kSleep) {
            Chime(659U, 440U, 0U);
        } else if (next == kHappy) {
            Chime(784U, 988U, 1175U);
        } else if (next == kWorry) {
            Chime(440U, 370U, 0U);
        }
        state = next;
    };

    // One signal is a touch: down holds the kind and a number, each move holds
    // two characters of text, and up completes it.
    int32_t kind = 0;
    int32_t amount = 0;
    Text incoming;
    auto Receive = [&](const micropixel::TouchEvent& touch) {
        const int32_t x = touch.x() / scale;
        const int32_t y = touch.y() / scale;
        if (touch.phase() == micropixel::TouchPhase::kDown) {
            kind = x / 10;
            amount = (y - 30) / 2;
            if (kind == 20) {
                incoming.Clear();
            }
        } else if (touch.phase() == micropixel::TouchPhase::kMove) {
            const char pair[3]{static_cast<char>(' ' + x / 3), static_cast<char>(' ' + (y - 20) / 2), '\0'};
            incoming.Append(pair);
        } else {
            quiet = 0U;
            linked = true;
            if (kind < kStates) {
                Enter(kind);
                const bool now_working = kind != kSleep;
                if (now_working != working) {
                    working = now_working;
                    (void)mode_button.SetText(ModeText());
                }
                if (amount != waiting) {
                    waiting = amount;
                    (void)review_button.SetText(ReviewText().c_str());
                    (void)review_button.SetStyle(ReviewStyle());
                }
                asked = 0U;
            } else if (kind == 22) {
                status = incoming;
                Say(status.c_str());
                restore = 0U;
            }
            dirty = true;
        }
    };

    auto ticker = app.timers().Every(micropixel::Duration::Milliseconds(kTickMs)).value();
    app.log().Info("Co-Operant: ready");

    // With --probe the app only reports what arrives. Used to test the USB link.
    const bool probe = args.FindValue("--probe") != nullptr;

    app.Run([&](const micropixel::Event& event) {
        if (event.type() == micropixel::EventType::kResume) {
            dirty = true;
        }
        if (const micropixel::TouchEvent* touch = event.touch(); touch != nullptr) {
            if (probe) {
                Text seen;
                seen.Append("P");
                seen.AppendUint(static_cast<uint32_t>(touch->phase()));
                seen.Append(" ");
                seen.AppendUint(touch->id());
                seen.Append(" ");
                seen.AppendUint(static_cast<uint32_t>(touch->y() / scale * 296 + touch->x() / scale));
                app.log().Info(seen.c_str());
                return;
            }
            if ((touch->id() & Voice::kMarker) != 0U) {
                quiet = 0U;
                asked = 0U;
                restore = 0U;
                voice.Receive(touch->id(), static_cast<uint32_t>(touch->y() / scale * 296 + touch->x() / scale));
                return;
            }
            if (touch->id() == kSignal) {
                Receive(*touch);
                return;
            }
            const auto to_mode = mode_button.OnTouch(*touch);
            const auto to_review = review_button.OnTouch(*touch);
            dirty = dirty || to_mode.visual_changed || to_review.visual_changed;
            const bool down = touch->phase() == micropixel::TouchPhase::kDown;
            const bool up = touch->phase() == micropixel::TouchPhase::kUp;
            const bool face = touch->y() < status_top;
            if (down) {
                on_face = face;
            }
            // The eyes follow a finger on the face.
            finger = on_face && !up && touch->phase() != micropixel::TouchPhase::kCancel;
            look_x = finger ? (touch->x() - centre) / 8 : 0;
            look_y = finger ? (touch->y() - eye_centre) / 8 : 0;
            if (to_mode.clicked) {
                app.log().Info(working ? "OPERANT:owner" : "OPERANT:cooperant");
                Say("Asking Operant...");
                asked = 6000U / kTickMs;
            } else if (to_review.clicked) {
                app.log().Info("OPERANT:review");
                Say("Look at Operant on your laptop.");
                restore = 4000U / kTickMs;
            } else if (up && on_face && face) {
                delight = 700U / kTickMs;
                if (working) {
                    app.log().Info("OPERANT:talk");
                    asked = 6000U / kTickMs;
                } else {
                    Chime(784U, 988U, 0U);
                    Say(linked ? "Press Use Co-Operant and I'll join you." : "Open Operant on your laptop and press Connect.");
                    restore = 4000U / kTickMs;
                }
            }
            dirty = true;
        }
        if (event.TimerFrom(ticker) != nullptr) {
            ++tick;
            if (voice.active()) {
                quiet = 0U;
                if (voice.Tick(audio)) {
                    app.log().Info("OPERANT:said");
                }
                if (const char* words = voice.TakeWords(); words != nullptr) {
                    status.Clear();
                    status.Append(words);
                    Say(words);
                    dirty = true;
                }
            }
            for (Note& note : notes) {
                if (note.pitch != 0U && tick >= note.at) {
                    if (sound) {
                        (void)audio.Play({.frequency_hz = note.pitch,
                                          .duration = micropixel::Duration::Milliseconds(130U),
                                          .volume_per_mille = 90U,
                                          .release = micropixel::Duration::Milliseconds(70U)});
                    }
                    note.pitch = 0U;
                }
            }
            if (linked && ++quiet == kSilence) {
                linked = false;
                working = false;
                (void)mode_button.SetText(ModeText());
                Enter(kSleep);
                status.Clear();
                status.Append("Operant is closed. Open it on your laptop to wake me.");
                Say(status.c_str());
                dirty = true;
            }
            if (asked != 0U && --asked == 0U) {
                Say("No answer. Is Operant open and connected?");
                restore = 6000U / kTickMs;
                dirty = true;
            } else if (restore != 0U && --restore == 0U) {
                Say(status.c_str());
                dirty = true;
            }
            if (delight != 0U) {
                --delight;
            }

            // Where the eyes should be for this state.
            const int32_t mood = voice.audible() ? static_cast<int32_t>(kSpeak) : delight != 0U ? static_cast<int32_t>(kHappy) : state;
            int32_t width = 44;
            int32_t height = 56;
            int32_t x = look_x;
            int32_t y = look_y;
            if (mood == kSleep) {
                height = 9;
                y += Px(Swing(tick, 90U) / 40);
            } else if (mood == kListen) {
                width = 48;
                height = 62 + Swing(tick, 40U) / 25;
            } else if (mood == kThink) {
                height = 40;
                x += Px(12);
                y -= Px(8);
            } else if (mood == kSpeak) {
                height = 52 + Swing(tick, 11U) / 14;
            } else if (mood == kHappy) {
                width = 54;
                height = 48;
                y -= Px(4);
            } else if (mood == kSmile) {
                width = 52;
                height = 50;
                x += !finger && (tick / 45U) % 7U == 2U ? -Px(7) : 0;
            } else if (mood == kWorry) {
                width = 42;
                height = 46;
                y += Px(3);
                x += finger ? 0 : Px((Swing(tick, 120U) - 50) / 12);
            } else if (mood == kWork && !finger) {
                height = 44;
                const uint32_t phase = (tick / 18U) % 4U;
                x += phase == 1U ? -Px(12) : phase == 3U ? Px(12) : 0;
                y += Px(5);
            } else if (!finger) {
                const uint32_t glance = (tick / 45U) % 7U;
                x += glance == 2U ? -Px(9) : glance == 5U ? Px(9) : 0;
            }
            const uint32_t blink = tick % 93U;
            if (mood != kSleep && mood != kHappy && mood != kSmile && blink >= 88U && blink < 91U) {
                height = 5;
            }
            const bool smiling = mood == kSmile || mood == kHappy;
            const int32_t next_lid = Ease(lid, smiling ? Px(26) : mood == kWorry ? -Px(15) : 0);
            const int32_t next_curve = Ease(curve, smiling ? Px(9) : mood == kWorry ? -Px(7) : 0);
            const bool bent = next_curve != curve;
            const bool lids_moved = next_lid != lid;
            lid = next_lid;
            curve = next_curve;
            for (int32_t i = 0; i < 2; ++i) {
                const Shape goal{centre + (i == 0 ? -1 : 1) * Px(42) + x, eye_centre + y, Px(width), Px(height)};
                Shape& eye = eyes[i];
                const Shape next{Ease(eye.x, goal.x), Ease(eye.y, goal.y), Ease(eye.width, goal.width),
                                 Ease(eye.height, goal.height)};
                if (next.x != eye.x || next.y != eye.y || next.width != eye.width || next.height != eye.height || lids_moved) {
                    eye = next;
                    const int32_t small = eye.width < eye.height ? eye.width : eye.height;
                    const int32_t radius = small / 2 < Px(15) ? small / 2 : Px(15);
                    eye_nodes[i].SetRect(Box(eye));
                    eye_nodes[i].SetRadius(static_cast<uint32_t>(radius));
                    // A smile cuts an arch out of the bottom; worry lowers the top.
                    const int32_t deep = lid > 0 ? lid : -lid;
                    const int32_t cut = deep < eye.height / 2 ? deep : eye.height / 2;
                    const int32_t wide = eye.width + Px(6);
                    const int32_t edge = lid > 0 ? eye.y + eye.height / 2 - cut : eye.y - eye.height / 2 - Px(4);
                    lids[i].SetVisible(deep > Px(2));
                    lids[i].SetRect({eye.x - wide / 2, edge, wide, cut + Px(4)});
                    lids[i].SetRadius(static_cast<uint32_t>(lid > 0 ? (cut + Px(4)) / 2 : 0));
                    dirty = true;
                }
            }
            // The mouth: a voice wave while talking or listening, dots while thinking.
            for (uint32_t i = 0U; i < kBars; ++i) {
                int32_t goal = 0;
                if (voice.audible()) {
                    // The mouth opens with the sound itself.
                    const int32_t open = voice.level() > 12 ? voice.level() - 12 : 0;
                    goal = 6 + open * (i == 2U ? 22 : i % 2U == 1U ? 16 : 9) * (70 + Swing(tick * 5U + i * 31U, 47U) * 3 / 10) / 1500;
                } else if (mood == kSpeak) {
                    goal = 6 + Swing(tick * 7U + i * 37U, 61U + i * 9U) * (i == 2U ? 20 : i % 2U == 1U ? 16 : 10) / 100;
                } else if (mood == kListen) {
                    goal = 6 + Swing(tick * 2U + i * 9U, 50U) * 7 / 100;
                } else if (smiling || mood == kWorry) {
                    goal = 8;
                } else if (mood == kThink && i > 0U && i < 4U) {
                    goal = (tick / 6U) % 3U == i - 1U ? 9 : 6;
                }
                const int32_t next = Ease(bars[i], Px(goal));
                if (next != bars[i] || bent) {
                    bars[i] = next;
                    const int32_t tall = next < Px(6) ? Px(6) : next;
                    bar_nodes[i].SetVisible(next > Px(2));
                    const int32_t out = static_cast<int32_t>(i) - 2;
                    const int32_t bend = curve * (out * out - 2) / 4;
                    bar_nodes[i].SetRect({centre + Px(static_cast<int32_t>(i) * 13 - 26) - Px(3), mouth_centre - bend - tall / 2,
                                          Px(6), tall});
                    dirty = true;
                }
            }
        }
        if (dirty && renderer.Present(scene).has_value()) {
            dirty = false;
        }
    });
    return 0;
}
