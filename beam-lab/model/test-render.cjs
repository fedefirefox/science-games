// Run the same beamline code as the browser. Track frame boundaries and
// blending explicitly so a broken draw cannot silently pass a physics test.
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f+'.js'),'utf8');
const W=838,H=496,noop=()=>{},stack=[],buttons={};
let tick,arcs=0,backgrounds=0,frames=0;
const context={
 globalCompositeOperation:'source-over',
 save(){stack.push(this.globalCompositeOperation)},
 restore(){this.globalCompositeOperation=stack.pop()},
 createRadialGradient(){return {addColorStop:noop}},
 fillRect(x,y,w,h){
  if(x===0&&y===0&&w===W&&h===H){
   assert.equal(this.globalCompositeOperation,'source-over','background must replace last frame');
   backgrounds++;
  }
 },
 arc(x,y,r){assert(Number.isFinite(x+y+r)&&r>0);arcs++},
 beginPath:noop,moveTo:noop,lineTo:noop,stroke:noop,fill:noop,setTransform:noop,
 translate:noop,rotate:noop,scale:noop
};
const canvas={clientWidth:W,clientHeight:H,getContext:()=>context};
const {M,SCANS,scene}=new Function('canvas','$','pressed','iconButton','matchMedia','requestAnimationFrame','ResizeObserver','devicePixelRatio','sci','set',
 [read('data'),read('physics'),read('beam'),'return {M,SCANS,scene:beamScene(canvas)}'].join('\n'))(
 canvas,id=>buttons[id]??={style:{setProperty:noop}},noop,noop,()=>({matches:false}),fn=>tick=fn,class{observe(){}},1,String,noop
);
function frame(){
 arcs=0;
 tick(++frames*40);
 assert.equal(backgrounds,frames);
 assert.equal(context.globalCompositeOperation,'source-over');
 assert.equal(stack.length,0);
 assert(arcs>20,'missing particles');
}
for(const c of [3,2,1]){
 for(const [w,rows] of SCANS[c]){
  const e=c===1?.125:.25;
  scene.update({c,w,e,sigma:M.sigma,k:M.required(e,M.sigma,M.peakU),curve:M.curve(rows)});
  scene.fly(-1);buttons.follow.onclick();frame();frame();
  buttons.chase.onclick();frame();scene.fly(.78);frame();
 }
}
// Ensure that extreme charge and size combinations cannot overrun the
// particle buffer, and that parameter changes move between successive frames.
let positions=[],record=context.arc;
context.arc=(x,y,r)=>{record(x,y,r);if(positions.length<25)positions.push(x,y)};
for(const c of [1,2,3]){
 const [w,rows]=SCANS[c][2];
 scene.fly(-1);buttons.follow.onclick();
 for(const [sigma,k] of [[4,20000],[80,.001]]){
  scene.update({c,w,e:.2,sigma,k,curve:M.curve(rows)});
  positions=[];frame();const previous=positions;positions=[];frame();
  assert.notDeepEqual(positions,previous);
 }
}
context.globalCompositeOperation='lighter';frame();
console.log('PASS',frames,'frames across all profiles, durations and cameras');

