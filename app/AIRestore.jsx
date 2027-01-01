"use client";
import {useRef,useState} from "react";
const MODEL="https://huggingface.co/othytenk/lama-int4-int8/resolve/main/lama_int4_int8_r4.onnx";
const ORT="https://cdn.jsdelivr.net/npm/onnxruntime-web@1.30.0/dist/";
export default function AIRestore({baseRef,overlayRef,onApply,onClose}){
 const mask=useRef(null), drawing=useRef(false), result=useRef(null), session=useRef(null);
 const [size,setSize]=useState(5),[busy,setBusy]=useState(false),[msg,setMsg]=useState("Pinta de rojo la mancha o el objeto que quieres quitar."),[ready,setReady]=useState(false),[marked,setMarked]=useState(false);
 const [preview,setPreview]=useState(null);
 const base=baseRef.current, overlay=overlayRef.current;
 function point(e){const r=mask.current.getBoundingClientRect();return {x:(e.clientX-r.left)*512/r.width,y:(e.clientY-r.top)*512/r.height};}
 function paint(e,start){if(busy||ready)return;const p=point(e),c=mask.current.getContext("2d");c.fillStyle="rgba(255,55,55,.65)";c.strokeStyle=c.fillStyle;c.lineWidth=size*5.12;c.lineCap="round";
 if(start){drawing.current=p;e.currentTarget.setPointerCapture(e.pointerId);c.beginPath();c.arc(p.x,p.y,c.lineWidth/2,0,Math.PI*2);c.fill();setMarked(true);}
 else if(drawing.current){c.beginPath();c.moveTo(drawing.current.x,drawing.current.y);c.lineTo(p.x,p.y);c.stroke();drawing.current=p;}}
 function clear(){mask.current.getContext("2d").clearRect(0,0,512,512);setMarked(false);setReady(false);setPreview(null);result.current=null;setMsg("Pinta la zona que quieres reparar.");}
 async function run(){
 if(!marked||busy)return;setBusy(true);setMsg("Cargando el modelo ligero de IA (aprox. 37 MB). La primera vez puede tardar y consumir datos.");
 try{
 const ort=await import(/* webpackIgnore: true */ "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.30.0/dist/ort.min.mjs");
 ort.env.wasm.wasmPaths=ORT;
 ort.env.wasm.numThreads=1;
 if(!session.current){
  const options={graphOptimizationLevel:"all",extra:{session:{disable_quant_qdq:"1"}}};
  if(typeof navigator!=="undefined"&&"gpu" in navigator){
   try{session.current=await ort.InferenceSession.create(MODEL,{...options,executionProviders:["webgpu"]});}catch{}
  }
  if(!session.current)session.current=await ort.InferenceSession.create(MODEL,{...options,executionProviders:["wasm"]});
 }
 setMsg("Reconstruyendo la zona seleccionada…");
 const src=document.createElement("canvas");src.width=src.height=512;const c=src.getContext("2d",{willReadFrequently:true});
 c.drawImage(base,0,0,512,512);c.drawImage(overlay,0,0,512,512);
 const pix=c.getImageData(0,0,512,512).data, m=mask.current.getContext("2d").getImageData(0,0,512,512).data,N=512*512;
 const input=new Float32Array(N*3),ms=new Float32Array(N);
 for(let i=0;i<N;i++){for(let k=0;k<3;k++)input[k*N+i]=pix[4*i+k]/255;ms[i]=m[4*i+3]>0?1:0;}
 const out=await session.current.run({image:new ort.Tensor("float32",input,[1,3,512,512]),mask:new ort.Tensor("float32",ms,[1,1,512,512])});
 const data=out.output.data, patch=c.createImageData(512,512);
 for(let i=0;i<N;i++){if(!ms[i])continue;for(let k=0;k<3;k++)patch.data[4*i+k]=Math.max(0,Math.min(255,data[k*N+i]));patch.data[4*i+3]=255;}
 const p=document.createElement("canvas");p.width=p.height=512;p.getContext("2d").putImageData(patch,0,0);result.current=p;
 c.drawImage(p,0,0);setPreview(src.toDataURL());setReady(true);setMsg("Resultado generado. Revisa antes de aplicar.");
 }catch(e){setMsg("No se pudo ejecutar la IA en este dispositivo. Revisa tu conexión y memoria e inténtalo de nuevo.");}
 finally{setBusy(false);}
 }
 function apply(){if(!result.current)return;onApply(result.current);onClose();}
 const button={padding:"12px",borderRadius:10,border:"1px solid #566273",background:"#26313e",color:"white",fontWeight:700};
 return <div role="dialog" aria-modal="true" aria-label="Restauración con IA" style={{position:"fixed",inset:0,zIndex:1000,background:"#000b",display:"grid",placeItems:"center",padding:12}}>
 <div style={{background:"#171a21",color:"white",borderRadius:16,padding:16,width:"min(100%,500px)",maxHeight:"90vh",overflow:"auto",boxSizing:"border-box"}}>
 <h2 style={{margin:"0 0 8px"}}>✨ Restaurar con IA</h2>
 <p style={{fontSize:14,color:"#cbd5e1"}}>{msg}</p>
 <div style={{position:"relative",width:"100%",aspectRatio:base.width+"/"+base.height,background:"#111"}}>
 {preview&&ready?<img src={preview} alt="Resultado IA" style={{width:"100%",height:"100%"}}/>:<>
 <canvas width={512} height={512} ref={el=>{if(el){const c=el.getContext("2d");c.drawImage(base,0,0,512,512);c.drawImage(overlay,0,0,512,512);}}} style={{position:"absolute",width:"100%",height:"100%"}}/>
 <canvas width={512} height={512} ref={mask} onPointerDown={e=>paint(e,true)} onPointerMove={e=>paint(e,false)} onPointerUp={()=>drawing.current=false} onPointerCancel={()=>drawing.current=false} style={{position:"absolute",width:"100%",height:"100%",touchAction:"none"}}/></>}
 </div>
 {!ready&&<label style={{display:"block",margin:"12px 0"}}>Tamaño del pincel<input type="range" min="1" max="20" value={size} disabled={busy} onChange={e=>setSize(+e.target.value)} style={{width:"100%"}}/></label>}
 <p style={{fontSize:12,color:"#aab3c0"}}>El modelo ligero se descarga al dispositivo (aprox. 37 MB). La foto se procesa localmente: no se envía a un servidor. Usa WebGPU si está disponible y WASM como respaldo; no requiere créditos.</p>
 <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
 {!ready?<button style={button} disabled={!marked||busy} onClick={run}>{busy?"Procesando…":"Reconstruir con IA"}</button>:<button style={button} onClick={apply}>Aplicar resultado</button>}
 <button style={button} disabled={busy} onClick={clear}>Limpiar selección</button>
 <button style={button} disabled={busy} onClick={onClose}>Cerrar</button></div>
 </div></div>;
}