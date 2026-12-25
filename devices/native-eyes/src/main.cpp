#include <Arduino.h>
#include <SPI.h>
struct Reg {uint8_t cmd,data[32],n,ms;};
const Reg initPanel[]={{0x36,{8},1,0},
    {0xDF, {0x98, 0x53}, 2, 0},
    {0xDE, {0x00}, 1, 0},
    {0xB2, {0x25}, 1, 0},
    {0xB7, {0x00, 0x29, 0x00, 0x51}, 4, 0},
    {0xBB, {0x4F, 0x1A, 0x55, 0x73, 0x63, 0xF0}, 6, 0},
    {0xC0, {0x44, 0xA4}, 2, 0},
    {0xC1, {0x12}, 1, 0},
    {0xC3, {0x7D, 0x07, 0x14, 0x06, 0xC8, 0x71, 0x6C, 0x77}, 8, 0},
    {0xC4, {0x00, 0x00, 0x94, 0x79, 0x25, 0x0A, 0x16, 0x79, 0x25, 0x0A, 0x16, 0x82}, 12, 0},
    {0xC8, {0x3F, 0x34, 0x2D, 0x26, 0x2B, 0x2B, 0x25, 0x24, 0x23, 0x22, 0x20, 0x17, 0x14, 0x0E, 0x06, 0x00,
                       0x3F, 0x34, 0x2D, 0x26, 0x2B, 0x2B, 0x25, 0x24, 0x23, 0x22, 0x20, 0x17, 0x14, 0x0E, 0x06, 0x00}, 32, 0},
    {0xD0, {0x04, 0x06, 0x6B, 0x0F, 0x00}, 5, 0},
    {0xD7, {0x00, 0x30}, 2, 0},
    {0xE6, {0x10}, 1, 0},
    {0xDE, {0x01}, 1, 0},
    {0xB7, {0x03, 0x13, 0xEF, 0x35, 0x35}, 5, 0},
    {0xC1, {0x14, 0x15, 0xC0}, 3, 0},
    {0xC2, {0x06, 0x3A}, 2, 0},
    {0xC4, {0x72, 0x12}, 2, 0},
    {0xBE, {0x00}, 1, 0},
    {0xDE, {0x00}, 1, 0},
    {0x35, {0x00}, 1, 0},
    {0x3A, {0x05}, 1, 0},                    // RGB565
    {0x2A, {0x00, 0x00, 0x00, 0xEF}, 4, 0},  // CASET 0..239
    {0x2B, {0x00, 0x00, 0x01, 0x27}, 4, 0},  // RASET 0..295
    {0x11, {0x00}, 0, 120},                  // sleep out
    {0x29, {0x00}, 0, 10},                   // display on
};
void cmd(uint8_t c,const uint8_t* d=nullptr,int n=0){
 digitalWrite(14,LOW); digitalWrite(8,LOW); SPI.transfer(c);digitalWrite(8,HIGH);
 if(n) SPI.writeBytes(d,n);
 digitalWrite(14,HIGH);
}
void rect(int x,int y,int w,int h){
 uint8_t col[]={0,(uint8_t)x,0,(uint8_t)(x+w-1)};
 uint8_t row[]={(uint8_t)(y>>8),(uint8_t)y,(uint8_t)((y+h-1)>>8),(uint8_t)(y+h-1)};
 cmd(0x2a,col,4);cmd(0x2b,row,4);cmd(0x2c);digitalWrite(14,LOW);
}
uint8_t lineBuf[480];
void eyes(int h){
 rect(40,104,160,88);
 for(int y=-44;y<44;y++){
  int r=min(h/2,24),dy=max(0,abs(2*y+1)/2-h/2+r);
  int dx=dy>=r?0:24-r+int(sqrtf(r*r-dy*dy));
  for(int x=0;x<160;x++){
   bool on=abs(2*x+1-52)<2*dx || abs(2*x+1-268)<2*dx;
   lineBuf[2*x]=on?0x57:0; lineBuf[2*x+1]=on?0x3d:0;
  }
  SPI.writeBytes(lineBuf,320);
 }
 digitalWrite(14,HIGH);
}
void setup(){
 for(int p:{2,4,13,14,8,17}) {pinMode(p,OUTPUT); digitalWrite(p,p==14);}
 Serial.begin(115200);
 delay(30);digitalWrite(17,HIGH);delay(150);
 SPI.begin(9,-1,10,-1);
 SPI.beginTransaction(SPISettings(20000000,MSBFIRST,SPI_MODE0));
 for(auto &reg:initPanel){cmd(reg.cmd,reg.data,reg.n);if(reg.ms)delay(reg.ms);}
 rect(0,0,240,296);for(int i=0;i<296;i++)SPI.writeBytes(lineBuf,480);
 digitalWrite(14,HIGH);digitalWrite(13,HIGH);eyes(88);
}
void loop(){
 Serial.println("OPERANT_EYES_RUNNING");delay(4100);
 for(int h:{70,44,20,6,6,20,44,70,88}){eyes(h);delay(14);}
}
