import assert from 'node:assert/strict';
import {validateMotion,validateStationary} from '../app/face-motion';
import {validatePair} from '../app/face-math';
import {openFaceCamera,captureDescriptor,captureMotion,captureSequence,inspectCapture,loadFaceEngine} from '../app/face-client';
// Exercise capture scheduling with a fake engine. This is not a camera accuracy benchmark.
let detections=0,descriptions=0,aligned=0,canvases=0,frameVersion=0;
const descriptor=Array(128).fill(.1);
const alternateDescriptor=Array(128).fill(.14);
let queuedDescriptors:number[][]=[];let lastMatchedFrame=0;
const eye=(x:number,ratio:number)=>[{x:x-10,y:100},{x:x-5,y:100-ratio*10},{x:x+5,y:100-ratio*10},{x:x+10,y:100},{x:x+5,y:100+ratio*10},{x:x-5,y:100+ratio*10}];
let prompt='',mode='normal';
let cameraScores=[0.99],alternateScores:number[]=[];
let backend="";
const api={tf:{getBackend:()=>backend,setBackend:async(name:string)=>{backend=name;return true},ready:async()=>{}},nets:Object.fromEntries(['ssdMobilenetv1','tinyFaceDetector','faceLandmark68Net','faceRecognitionNet'].map(n=>[n,{loadFromUri:async()=>{},detectLandmarks:async()=>{if(backend==="webgl")throw Error("Shader unavailable")}}])),SsdMobilenetv1Options:class{constructor(readonly options:{minConfidence:number}){}},
 TinyFaceDetectorOptions:class{constructor(readonly options:{scoreThreshold:number}){}},
 detectAllFaces(input:{width:number;height:number},{options}:{options:{minConfidence?:number;scoreThreshold?:number}}){detections++;return {withFaceLandmarks:async()=>{if(mode==='gpu-error')throw Error('Tensor backend failed');
  // Every other poll deliberately fails the eye/head action; descriptors must
  // only run after the landmark gate accepts a frame.
  const active=detections%2===0,ratio=mode==='eyes-closed'?.1:active&&prompt.includes('Close BOTH')?.1:.28;
  const yaw=active&&prompt.includes('LEFT')?.3:0;
  const scores=options.scoreThreshold!==undefined?(mode==='tiny-square-only'&&input.width!==input.height?[]:alternateScores):mode==='square-only'&&input.width!==input.height?[]:cameraScores;
  return scores.filter(score=>score>=(options.minConfidence??options.scoreThreshold??1)).map(score=>({detection:{score,box:{x:40,y:40,width:220,height:220}},landmarks:{getLeftEye:()=>eye(100,ratio),getRightEye:()=>eye(160,ratio),getNose:()=>[{}, {}, {}, {x:130+yaw*60,y:130}],align:(_n:unknown,options:{useDlibAlignment:boolean})=>{assert.equal(options.useDlibAlignment,true);aligned++;return {}}}}));
 }};},
 extractFaces:async()=>{const version=frameVersion;await new Promise(r=>setTimeout(r,1));assert.equal(frameVersion,version,'Guidance and capture must not overwrite a frame during recognition');return [{}]},computeFaceDescriptor:async()=>{descriptions++;lastMatchedFrame=frameVersion;return queuedDescriptors.shift()??descriptor;},
};
const pixels=new Uint8ClampedArray(220*220*4);for(let i=0;i<pixels.length;i+=4){const v=((i/4)%2)*100+80;pixels[i]=pixels[i+1]=pixels[i+2]=v;pixels[i+3]=255;}
Object.defineProperty(globalThis,'window',{value:{faceapi:api}});
Object.defineProperty(globalThis,'document',{value:{createElement:()=>{canvases++;let crop=0;return {width:0,height:0,toDataURL:()=>String(crop),getContext:()=>({drawImage(source:unknown){if(source===video)frameVersion++;else crop=frameVersion},getImageData:()=>({data:pixels})})}}}});
const video={videoWidth:640,videoHeight:480,readyState:2} as HTMLVideoElement;
const now=Date.now;let clock=100000;Date.now=()=>clock+=200;
try{
 let attempts=0;
 const devices={getUserMedia:async(options:MediaStreamConstraints)=>{
  attempts++;
  if(attempts===1)throw new DOMException('Resolution','OverconstrainedError');
  assert.deepEqual(options,{video:{facingMode:'user'},audio:false});
  return {} as MediaStream;
 }};
 Object.defineProperty(globalThis,'navigator',{value:{mediaDevices:devices},configurable:true});
 await openFaceCamera();
 assert.equal(attempts,2);
 devices.getUserMedia=async()=>{attempts++;throw new DOMException('Denied','NotAllowedError')};
 await assert.rejects(openFaceCamera(),/Denied/);
 assert.equal(attempts,3);
 await loadFaceEngine();assert.equal(backend,"cpu");assert.equal(descriptions,1,'Recognition is warmed before a real capture');
 await loadFaceEngine();assert.equal(descriptions,1,'Warm-up must run only once per engine');
 detections=0;descriptions=0;canvases=0;
 assert.deepEqual(await captureDescriptor(video),descriptor);
 const frames=await captureMotion(video,['eyes','right'],clock,s=>prompt=s,()=>true);
 assert.equal(frames.length,6);assert.equal(descriptions,7);assert.equal(aligned,7);
 assert.ok(detections>descriptions,'Polling must skip unnecessary recognition work');
 assert.equal(canvases,1,'A single video should reuse its capture canvas');
 const before=descriptions;const guidance=await inspectCapture(video);assert.equal(guidance.ready,true);assert.equal(descriptions,before,'Guidance must not run recognition');
 const captures=await Promise.all([captureDescriptor(video),inspectCapture(video),captureDescriptor(video)]);assert.deepEqual(captures[0],descriptor);assert.deepEqual(captures[2],descriptor);assert.equal(canvases,1);
 const beforeSequence=descriptions;const sequence=await captureSequence(video,['eyes','right'],clock,s=>prompt=s,()=>true);assert.equal(descriptions-beforeSequence,6,'Use six motion descriptors, not eight separate captures');assert.equal(sequence.samples[0],sequence.frames[0].descriptor);assert.equal(sequence.samples[1],sequence.frames[5].descriptor);validatePair(sequence.samples);assert.equal(validateMotion(['eyes','right'],sequence.frames,sequence.samples,70000),true);
 mode='eyes-closed';assert.equal((await inspectCapture(video)).ready,true,'Natural eye shape must not block a head-turn check');
 const beforeStill=descriptions;const still=await captureSequence(video,[],clock,s=>prompt=s,()=>true);assert.equal(descriptions-beforeStill,2,'Stationary capture should run recognition twice');assert.equal(still.frames.length,2);validatePair(still.samples);validateStationary(still.frames,still.samples,20000);
 queuedDescriptors=[descriptor,alternateDescriptor,alternateDescriptor];
 const beforeRetry=descriptions;
 const retried=await captureSequence(video,[],clock,()=>{},()=>true,true);
 assert.equal(retried.photo,String(lastMatchedFrame),'Photo comes from the last matched frame');
 assert.equal(descriptions-beforeRetry,3,'Keep the latest clean frame when a pair is inconsistent');
 assert.deepEqual(retried.samples,[alternateDescriptor,alternateDescriptor]);
 validateStationary(retried.frames,retried.samples,20000);
 const realTimeout=globalThis.setTimeout;const waits:number[]=[];globalThis.setTimeout=((callback:()=>void,delay?:number)=>{waits.push(delay||0);return realTimeout(callback,0)}) as typeof setTimeout;try{await captureSequence(video,[],clock,()=>{},()=>true);assert(!waits.includes(350),'Do not add a full 350ms wait after recognition has already taken time');}finally{globalThis.setTimeout=realTimeout;}
 mode='gpu-error';const beforeFailure=detections;await assert.rejects(()=>captureMotion(video,['eyes','right'],clock,s=>prompt=s,()=>true),/Tensor backend failed/);assert.equal(detections-beforeFailure,1,'Inference errors must fail immediately');
 mode='normal';
 const portrait={videoWidth:480,videoHeight:640,readyState:2} as HTMLVideoElement;
 cameraScores=[0.78];
 assert.equal((await inspectCapture(portrait)).ready,true,'A usable portrait frame should reach the capture gate');
 const portraitCapture=await captureSequence(portrait,[],clock,()=>{},()=>true);
 assert.equal(validateStationary(portraitCapture.frames,portraitCapture.samples,20000),true);
 cameraScores=[0.96,0.78];
 assert.equal((await inspectCapture(portrait)).ready,true,'A weak detection should not interrupt a strong face');
 cameraScores=[0.96,0.94];
 assert.equal((await inspectCapture(portrait)).reason,'multiple-faces','A second face still blocks the capture');
 cameraScores=[0.76,0.78];
 assert.equal((await inspectCapture(portrait)).reason,'multiple-faces','The fallback does not choose between two faces');
 cameraScores=[0.55];
 assert.equal((await inspectCapture(portrait)).reason,'no-face','Weak detections still fail');
 cameraScores=[0.99];
 mode='square-only';
 assert.equal((await inspectCapture(portrait)).ready,true,'A phone frame can recover with the square detector input');
 const squareCapture=await captureSequence(portrait,[],clock,()=>{},()=>true,true);
 assert.equal(validateStationary(squareCapture.frames,squareCapture.samples,20000),true);
 assert.equal(squareCapture.photo,String(lastMatchedFrame),'The fallback saves its accepted frame, not a later camera frame');
 cameraScores=[0.97,0.95];
 assert.equal((await inspectCapture(portrait)).reason,'multiple-faces','The square retry still rejects multiple faces');
 mode='normal';
 cameraScores=[0.99];
 await assert.rejects(()=>captureMotion(video,['eyes','right'],clock,()=>{},()=>false),/cancelled/);
 cameraScores=[];
 alternateScores=[0.76];
 assert.equal((await inspectCapture(portrait)).ready,true,'Alternate detector recovers a clear face after both SSD attempts miss');
 mode='tiny-square-only';
 const recovered=await captureSequence(portrait,[],clock,()=>{},()=>true,true);
 assert.equal(validateStationary(recovered.frames,recovered.samples,20000),true);
 assert.equal(recovered.photo,String(lastMatchedFrame));
 alternateScores=[0.76,0.61];
 assert.equal((await inspectCapture(portrait)).reason,'multiple-faces');
 alternateScores=[0.76];
 mode='normal';
 await inspectCapture(portrait);
 const polls=detections;
 assert.equal((await inspectCapture(portrait)).ready,true);
 assert.equal(detections-polls,1);
 const alternate=await captureSequence(portrait,[],clock,()=>{},()=>true);
 assert.equal(validateStationary(alternate.frames,alternate.samples,20000),true);
 alternateScores=[0.76,0.61];
 assert.equal((await inspectCapture(portrait)).reason,'multiple-faces','Alternate detector still rejects multiple faces');
 console.log(`PASS: ${detections} landmark polls use only ${descriptions} recognition calls; same Dlib alignment and reusable canvas`);
}finally{Date.now=now;}





