"use client";
import {useRef,useState,useEffect} from "react";
export default function AIRestore({baseRef,overlayRef,onApply,onClose}){
 const mask=useRef(null), drawing=useRef(false), result=useRef(null), worker=useRef(null), timer=useRef(null);
 const [size,setSize]=useState(5),[busy,setBusy]=useState(false),[msg,setMsg]=useState("Pinta de rojo la mancha o el objeto que quieres quitar."),[ready,setReady]=useState(false),[marked,setMarked]=useState(false);
 const [preview,setPreview]=useState(null);
 const base=baseRef.current, overlay=overlayRef.current;
 function point(e){const r=mask.current.getBoundingClientRect();return {x:(e.clientX-r.left)*512/r.width,y:(e.clientY-r.top)*512/r.height};}
 function paint(e,start){if(busy||ready)return;const p=point(e),c=mask.current.getContext("2d");c.fillStyle="rgba(255,55,55,.65)";c.strokeStyle=c.fillStyle;c.lineWidth=size*5.12;c.lineCap="round";
 if(start){drawing.current=p;e.currentTarget.setPointerCapture(e.pointerId);c.beginPath();c.arc(p.x,p.y,c.lineWidth/2,0,Math.PI*2);c.fill();setMarked(true);}
 else if(drawing.current){c.beginPath();c.moveTo(drawing.current.x,drawing.current.y);c.lineTo(p.x,p.y);c.stroke();drawing.current=p;}}
 function clear(){if(mask.current)mask.current.getContext("2d").clearRect(0,0,512,512);setMarked(false);setReady(false);setPreview(null);result.current=null;setMsg("Pinta la zona que quieres reparar.");}
 function stop(){if(worker.current){worker.current.terminate();worker.current=null;}clearTimeout(timer.current);timer.current=null;}
 function clearTimer(){clearTimeout(timer.current);timer.current=null;}
 useEffect(()=>()=>{if(worker.current)worker.current.terminate();clearTimeout(timer.current);},[]);
 function cancel(){stop();setBusy(false);setMsg("Procesamiento cancelado. Puedes ajustar la selección y volver a intentar.");}
 function run(){
 if(!marked||busy)return;setBusy(true);setMsg("Preparando la foto…");
 try{
 const src=document.createElement("canvas");src.width=src.height=512;const c=src.getContext("2d",{willReadFrequently:true});
 c.drawImage(base,0,0,512,512);c.drawImage(overlay,0,0,512,512);
 const pix=c.getImageData(0,0,512,512).data,m=mask.current.getContext("2d").getImageData(0,0,512,512).data,N=512*512;
 const input=new Float32Array(N*3),ms=new Float32Array(N);
 for(let i=0;i<N;i++){input[i]=pix[4*i]/255;input[N+i]=pix[4*i+1]/255;input[2*N+i]=pix[4*i+2]/255;ms[i]=m[4*i+3]>0?1:0;}
 const w=worker.current||(worker.current=new Worker("/ai-worker.js",{type:"module"}));
 const fail=(message)=>{stop();setBusy(false);setMsg(message);};
 clearTimer();
 timer.current=setTimeout(()=>fail("La restauración está tardando demasiado. Puedes cancelar e intentarlo de nuevo."),180000);
 w.onerror=()=>fail("No se pudo ejecutar el motor de IA en este navegador.");
 w.onmessage=({data})=>{
  if(data.type==="progress"){setMsg(data.message);return;}
  if(data.type==="error"){fail("Error de IA: "+data.message);return;}
  if(data.type==="result"){
   try{
    const patch=c.createImageData(512,512),out=data.output;
    if(out.length!==N*3)throw new Error("Formato de salida inesperado");
    for(let i=0;i<N;i++){if(!ms[i])continue;for(let k=0;k<3;k++)patch.data[4*i+k]=Math.max(0,Math.min(255,out[k*N+i]));patch.data[4*i+3]=255;}
    const p=document.createElement("canvas");p.width=p.height=512;p.getContext("2d").putImageData(patch,0,0);result.current=p;
    c.drawImage(p,0,0);setPreview(src.toDataURL());setReady(true);setMsg("Resultado generado. Revisa antes de aplicar.");
    clearTimer();setBusy(false);
   }catch(e){fail("No se pudo preparar el resultado: "+e.message);}
  }
 };
 setMsg("Preparando el motor de IA…");
 w.postMessage({input,mask:ms},[input.buffer]);
 }catch(e){stop();setBusy(false);setMsg("No se pudo iniciar la IA: "+e.message);}
 }
 function apply(){if(!result.current)return;onApply(result.current);onClose();}
 const button={padding:"12px",borderRadius:10,border:"1px solid #566273",background:"#26313e",color:"white",fontWeight:700};
 return <div role="dialog" aria-modal="true" aria-label="Restauración con IA" style={{position:"fixed",inset:0,zIndex:1000,background:"#000b",display:"grid",placeItems:"center",padding:12}}>
 <div style={{background:"#171a21",color:"white",borderRadius:16,padding:16,width:"min(100%,500px)",maxHeight:"90vh",overflow:"auto",boxSizing:"border-box"}}>
 <h2 style={{margin:"0 0 8px"}}>✨ Restaurar con IA</h2>
 <p style={{fontSize:14,color:"#cbd5e1"}}>Pinta de rojo la zona que quieres reparar.</p>
 <div style={{position:"relative",width:"100%",aspectRatio:base.width+"/"+base.height,background:"#111"}}>
 {preview&&ready?<img src={preview} alt="Resultado IA" style={{width:"100%",height:"100%"}}/>:<>
 <canvas width={512} height={512} ref={el=>{if(el){const c=el.getContext("2d");c.drawImage(base,0,0,512,512);c.drawImage(overlay,0,0,512,512);}}} style={{position:"absolute",width:"100%",height:"100%"}}/>
 <canvas width={512} height={512} ref={mask} onPointerDown={e=>paint(e,true)} onPointerMove={e=>paint(e,false)} onPointerUp={()=>drawing.current=false} onPointerCancel={()=>drawing.current=false} style={{position:"absolute",width:"100%",height:"100%",touchAction:"none"}}/></>}
 </div>
 {!ready&&<label style={{display:"block",margin:"12px 0"}}>Tamaño del pincel<input type="range" min="1" max="20" value={size} disabled={busy} onChange={e=>setSize(+e.target.value)} style={{width:"100%"}}/></label>}
 <p style={{fontSize:12,color:"#aab3c0"}}>La IA se descarga una vez y permanece lista mientras mantengas abierta esta herramienta. La foto se procesa localmente en el dispositivo; no requiere créditos.</p>
 <div role="status" aria-live="polite" style={{position:"sticky",bottom:0,background:"#171a21",padding:"8px 0",zIndex:2}}><p style={{fontSize:14,color:"#e2e8f0",overflowWrap:"anywhere",margin:"4px 0 8px"}}>{msg}</p><div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
 {!ready?<button style={button} disabled={!marked||busy} onClick={run}>{busy?"Procesando…":"Reconstruir con IA"}</button>:<button style={button} onClick={apply}>Aplicar resultado</button>}
 <button style={button} disabled={busy} onClick={clear}>Limpiar selección</button>
 {busy?<button style={button} onClick={cancel}>Cancelar</button>:<button style={button} onClick={onClose}>Cerrar</button>}</div></div>
 </div></div>;
}