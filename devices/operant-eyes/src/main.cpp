#include "sdk/micropixel.hpp"
#include <algorithm>
#include <cmath>
namespace mp = micropixel;
int main() {
  mp::Application app{};
  app.renderer().ConfigureDisplay({}).value();
  auto surface = app.renderer().CreateHostSurface(2, 1);
  if (!surface) return 1;
  const int w = surface->buffer_width(), h = surface->buffer_height();
  const auto cyan = mp::Color::Rgb(87,229,237);
  int last = -1;
  for (;;) {
    mp::Event e;
    while (app.PollEvent(e)) {
      if (e.type()==mp::EventType::kStop) return 0;
      if (e.type()==mp::EventType::kResume) {  last=-1; }
    }
    const int phase = int((app.clock().Now().microseconds()/1000)%4400);
    const int height = std::min(84,6+std::abs(phase-4200));
    uint32_t index=0;
    if (height==last || !surface->AcquireFree(index)) {
      mp::Event event; if(!app.WaitEventFor(event,mp::Duration::Milliseconds(30))) continue;
      if(event.type()==mp::EventType::kStop) return 0;
      if(event.type()==mp::EventType::kResume) {last=-1;}
      continue;
    }
    bool ok=true;
    auto result=surface->Update(index,[&](mp::RasterDrawList& list){
      ok=list.FillRect({0,0,w,h},mp::Color::Rgb(0,0,0));
      const int r=std::min(23,height/2);
      for(int cx : {w/2-56,w/2+56}) {
        for(int y=0;y<height;y++){
          int dy=std::max({0,r-y-1,y-height+r});
          int dx=23-r+int(std::sqrt(float(r*r-dy*dy)));
          ok=ok && list.FillRect({cx-dx,h/2-height/2+y,2*dx,1},cyan);
        }
      }
    });
    if(!result || !ok || !surface->Present(index)) return 1;
    last=height;
  }
}
