const ORT="https://cdn.jsdelivr.net/npm/onnxruntime-web@1.30.0/dist/";
const MODEL="https://huggingface.co/othytenk/lama-int4-int8/resolve/main/lama_int4_int8_r4.onnx";
let sessionPromise=null;
async function getSession(progress){
 if(sessionPromise)return sessionPromise;
 sessionPromise=(async()=>{
  progress("Cargando el motor de IA…");
  const ort=await import(ORT+"ort.min.mjs");
  ort.env.wasm.wasmPaths=ORT;
  const cores=self.navigator?.hardwareConcurrency||2;
  // WASM threads need cross-origin isolation; otherwise stay single-threaded for compatibility.
  ort.env.wasm.numThreads=self.crossOriginIsolated&&cores>2?Math.min(4,cores-1):1;
  progress("Descargando el modelo de IA…");
  const response=await fetch(MODEL,{cache:"force-cache"});
  if(!response.ok)throw new Error("Descarga del modelo: HTTP "+response.status);
  const total=Number(response.headers.get("content-length"))||0;
  const reader=response.body.getReader(),chunks=[];let received=0;
  for(;;){const {done,value}=await reader.read();if(done)break;chunks.push(value);received+=value.length;
   progress("Descargando IA: "+(total?Math.min(100,Math.round(received/total*100))+"%":(received/1048576).toFixed(1)+" MB"));}
  const bytes=new Uint8Array(received);let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  progress("Preparando el modelo…");
  return await ort.InferenceSession.create(bytes,{executionProviders:["wasm"],graphOptimizationLevel:"all"});
 })().catch(error=>{sessionPromise=null;throw error;});
 return sessionPromise;
}
self.onmessage=async({data})=>{
 try{
  const progress=message=>self.postMessage({type:"progress",message});
  const session=await getSession(progress);
  progress("Reconstruyendo la zona seleccionada…");
  const out=await session.run({
   image:new (await import(ORT+"ort.min.mjs")).Tensor("float32",data.input,[1,3,512,512]),
   mask:new (await import(ORT+"ort.min.mjs")).Tensor("float32",data.mask,[1,1,512,512])
  });
  const output=out[session.outputNames[0]].data;
  self.postMessage({type:"result",output},[output.buffer]);
 }catch(e){self.postMessage({type:"error",message:String(e?.message||e)});}
};