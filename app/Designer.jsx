"use client";
import {useEffect,useRef,useState} from "react";
const templates=[["Publicación",1080,1080,"#263b56"],["Historia",1080,1920,"#714b80"],["Invitación",1200,1600,"#a75a43"],["Horizontal",1600,900,"#285c50"]];
export default function Designer(){
 const canvas=useRef(null), drag=useRef(null);
 const [preset,P]=useState(0),[bg,B]=useState("#263b56"),[layers,L]=useState([]),[selected,S]=useState(null),[photo,F]=useState(null);
 const [,w,h]=templates[preset];
 const update=(id,patch)=>L(a=>a.map(x=>x.id===id?{...x,...patch}:x));
 const item=layers.find(x=>x.id===selected);
 function add(type,src){const id=Date.now()+Math.random();L(a=>[...a,{id,type,src,x:.5,y:.5,size:.09,color:"#ffffff",text:"Tu texto",opacity:1}]);S(id);}
 function draw(){const c=canvas.current;if(!c)return;const ctx=c.getContext("2d");ctx.clearRect(0,0,w,h);ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 layers.forEach(l=>{ctx.save();ctx.globalAlpha=l.opacity;ctx.fillStyle=l.color;const x=l.x*w,y=l.y*h;
 if(l.type==="text"){ctx.font="bold "+Math.round(l.size*w)+"px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(l.text,x,y,w*.94);}
 if(l.type==="shape"){ctx.fillRect(x-l.size*w/2,y-l.size*w/2,l.size*w,l.size*w);}
 if(l.type==="photo"&&l.src){const im=l.src;const width=l.size*w,height=width*im.naturalHeight/im.naturalWidth;ctx.drawImage(im,x-width/2,y-height/2,width,height);}
 ctx.restore();});}
 useEffect(draw,[bg,layers,preset]);
 function load(f){if(!f)return;const url=URL.createObjectURL(f),im=new Image();im.onload=()=>{add("photo",im);URL.revokeObjectURL(url);};im.onerror=()=>URL.revokeObjectURL(url);im.src=url;}
 function point(e){const r=canvas.current.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height};}
 function down(e){if(!item)return;const p=point(e);drag.current={id:item.id,dx:p.x-item.x,dy:p.y-item.y};e.currentTarget.setPointerCapture(e.pointerId);}
 function move(e){if(!drag.current)return;const p=point(e),d=drag.current;update(d.id,{x:Math.max(0,Math.min(1,p.x-d.dx)),y:Math.max(0,Math.min(1,p.y-d.dy))});}
 function save(){canvas.current.toBlob(b=>{if(!b)return;const u=URL.createObjectURL(b),a=document.createElement("a");a.href=u;a.download="mi-diseno.png";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);},"image/png");}
 const panel={background:"#171a21",border:"1px solid #303744",borderRadius:14,padding:14,marginBottom:12};
 const button={background:"#293240",color:"white",border:"1px solid #455064",borderRadius:10,padding:12,cursor:"pointer",fontSize:15};
 return <section><h2>Diseñador gráfico</h2><p>Elige un formato y agrega elementos sobre el lienzo.</p>
 <div style={panel}><b>Formato</b><div style={{display:"flex",flexWrap:"wrap",gap:8,marginTop:8}}>{templates.map(([name],i)=><button key={name} style={{...button,background:preset===i?"#486331":button.background}} onClick={()=>{P(i);B(templates[i][3]);}}>{name}</button>)}</div>
 <label style={{display:"block",marginTop:12}}>Fondo <input type="color" value={bg} onChange={e=>B(e.target.value)}/></label></div>
 <div style={panel}><canvas ref={canvas} width={w} height={h} onPointerDown={down} onPointerMove={move} onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null} style={{display:"block",width:"100%",maxWidth:560,maxHeight:"48vh",objectFit:"contain",margin:"auto",touchAction:"none",background:bg}}/>
 <p style={{fontSize:12}}>Selecciona un elemento en la lista y arrástralo sobre el lienzo.</p></div>
 <div style={panel}><div style={{display:"flex",flexWrap:"wrap",gap:8}}><button style={button} onClick={()=>add("text")}>＋ Texto</button><button style={button} onClick={()=>add("shape")}>＋ Figura</button><label style={button}>＋ Foto<input hidden type="file" accept="image/*" onChange={e=>{load(e.target.files?.[0]);e.target.value="";}}/></label><button style={button} onClick={save}>⬇ Guardar PNG</button></div>
 <h3>Capas</h3>{[...layers].reverse().map(l=><button key={l.id} style={{...button,margin:3,background:selected===l.id?"#486331":button.background}} onClick={()=>S(l.id)}>{l.type==="text"?l.text:l.type==="photo"?"Foto":"Figura"}</button>)}
 {item&&<div style={{display:"grid",gap:10,marginTop:12}}>{item.type==="text"&&<input value={item.text} onChange={e=>update(item.id,{text:e.target.value})} placeholder="Texto"/>}
 {item.type!=="photo"&&<label>Color <input type="color" value={item.color} onChange={e=>update(item.id,{color:e.target.value})}/></label>}
 <label>Tamaño <input type="range" min=".02" max="1.5" step=".01" value={item.size} onChange={e=>update(item.id,{size:+e.target.value})}/></label>
 <label>Transparencia <input type="range" min="0" max="1" step=".01" value={item.opacity} onChange={e=>update(item.id,{opacity:+e.target.value})}/></label>
 <div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button style={button} onClick={()=>L(a=>{const i=a.findIndex(x=>x.id===selected);if(i<0||i===a.length-1)return a;const b=[...a];[b[i],b[i+1]]=[b[i+1],b[i]];return b;})}>Subir capa</button><button style={button} onClick={()=>{L(a=>a.filter(x=>x.id!==selected));S(null);}}>Eliminar</button></div></div>}</div>
 </section>;
}
