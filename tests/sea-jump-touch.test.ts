import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error Standalone browser module is exercised directly in Node.
import {bindSeaControls,bindSeaJumpButton} from '../public/sea/controls.js';

class Surface extends EventTarget {
 disabled=false;dataset:Record<string,string>={};
 style={setProperty(){}};classList={toggle(){}};
 getBoundingClientRect(){return {left:0,top:0,width:116,height:116};}
 querySelector(){return {getBoundingClientRect:()=>({width:44})};}
 setPointerCapture(){}hasPointerCapture(){return false;}releasePointerCapture(){}
}
function emit(node:EventTarget,type:string,values:Record<string,unknown>={}){
 const event=new Event(type,{cancelable:true});for(const [key,value]of Object.entries(values))Object.defineProperty(event,key,{value});node.dispatchEvent(event);return event;
}
test('touch jump responds on press while joystick and camera fingers remain independent',()=>{
 const target=new Surface(),stick=new Surface(),jump=new Surface();let moves=[0,0],jumps=0;
 const controls=bindSeaControls({target,joystick:stick,buttons:[],isEnabled:()=>true,onMove:(x:number,z:number)=>{moves=[x,z]},onInteract(){}});
 const unbind=bindSeaJumpButton({button:jump,target,isEnabled:()=>true,onJump:()=>{jumps++}});
 try{
  emit(stick,'pointerdown',{pointerId:1,button:0,clientX:94,clientY:58});assert.ok(moves[0]>.9);
  emit(target,'pointerdown',{pointerId:2,clientX:240,clientY:300});
  emit(jump,'pointerdown',{pointerId:3,button:0});assert.equal(jumps,1,'jump must not wait for pointer release');assert.ok(moves[0]>.9);
  emit(target,'pointerup',{pointerId:2});emit(jump,'pointerup',{pointerId:3});emit(jump,'click',{detail:1});assert.equal(jumps,1,'compatibility click cannot jump again');assert.ok(moves[0]>.9);
  emit(target,'pointerup',{pointerId:1});assert.deepEqual(moves,[0,0],'movement stops synchronously on owner release');
 }finally{unbind();controls.destroy();}
});
test('touch jump respects disabled controls, cancellation, and keyboard or assistive activation',()=>{
 const target=new Surface(),button=new Surface();let enabled=true,jumps=0;
 const unbind=bindSeaJumpButton({button,target,isEnabled:()=>enabled,onJump:()=>{jumps++}});
 emit(button,'pointerdown',{pointerId:3,button:0});emit(button,'pointerdown',{pointerId:4,button:0});assert.equal(jumps,1);
 emit(target,'pointercancel',{pointerId:3});emit(button,'pointerdown',{pointerId:4,button:0});assert.equal(jumps,2);emit(target,'blur');
 enabled=false;emit(button,'click',{detail:0});assert.equal(jumps,2);
 enabled=true;button.disabled=true;emit(button,'pointerdown',{pointerId:5,button:0});assert.equal(jumps,2);
 button.disabled=false;emit(button,'click',{detail:0});assert.equal(jumps,3);unbind();emit(button,'click',{detail:0});assert.equal(jumps,3);
});
