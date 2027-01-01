import {Output,WebMOutputFormat,BufferTarget,CanvasSource,AudioSampleSource,AudioSample,Quality,Input,BlobSource,ALL_FORMATS} from 'mediabunny';

function pcm(bytes){
  const v=new DataView(bytes);if(v.byteLength<46||v.getUint32(0)!==0x52494646||v.getUint32(36)!==0x64617461)throw Error('A saved voice section is invalid.');
  const rate=v.getUint32(24,true),count=v.getUint32(40,true)/2;if(count*2+44!==bytes.byteLength)throw Error('A saved voice section is incomplete.');
  const samples=new Float32Array(count);for(let i=0;i<count;i++)samples[i]=v.getInt16(44+i*2,true)/32768;return {rate,samples,duration:count/rate};
}
const base64=bytes=>{let result='';for(let i=0;i<bytes.length;i+=8192)result+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(result);};

window.SciMentraRenderVideo=async({manifest,audioURL,progress=async()=>{},saveChunk})=>{
  const V=window.SciMentraVideoContract,P=window.SciMentraLessonPlayer;
  if(!manifest?.duration||!manifest.sections?.length||!saveChunk)throw Error('A complete video timeline is required.');
  const svg=document.querySelector('svg'),board=window.SciMentraChalkBoard.create(svg),canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');
  canvas.width=1920;canvas.height=1080;
  const target=new BufferTarget(),output=new Output({format:new WebMOutputFormat(),target});
  const video=new CanvasSource(canvas,{codec:'vp8',quality:new Quality({bitrate:800000}),keyFrameInterval:2,latencyMode:'quality'});
  const audio=new AudioSampleSource({codec:'opus',quality:new Quality({bitrate:64000})});
  output.addVideoTrack(video,{frameRate:12});output.addAudioTrack(audio,{languageCode:manifest.scope.language==='Telugu'?'tel':'eng'});output.setMetadataTags({title:manifest.lesson.title,artist:'SciMentra'});
  await output.start();let previousStage=-1,previousPage=-1;
  const heading=svg.querySelector('[data-tm=heading]'),count=svg.querySelector('[data-tm=count]');
  try{
    for(const section of manifest.sections){
      const response=await fetch(audioURL(section.id),{credentials:'omit',referrerPolicy:'no-referrer'});if(!response.ok)throw Error('A required voice section is unavailable.');
      const raw=pcm(await response.arrayBuffer());if(Math.abs(raw.duration-section.duration)>.02)throw Error('Saved voice does not match the video timeline.');
      const aSample=new AudioSample({format:'f32-planar',sampleRate:raw.rate,numberOfChannels:1,data:raw.samples,timestamp:section.start});
      try{await audio.add(aSample);}finally{aSample.close();}
      const first=Math.ceil(section.start*12),last=Math.ceil((section.start+section.duration)*12);
      for(let frame=first;frame<last;frame++){
        const time=frame/12,at=V.position(manifest,time),stage=manifest.lesson.stages[at.frame.stageIndex];
        if(previousStage!==at.frame.stageIndex||previousPage!==at.frame.page){
          previousStage=at.frame.stageIndex;previousPage=at.frame.page;board.prepare(stage,at.frame.page,stage.image);heading.textContent=stage.heading;count.textContent=manifest.scope.subtopic;
        }
        const fraction=P.frameProgress(at.frame,at.seconds,at.frame.duration);if(at.frame.legacy)board.paint(fraction);else board.paintTargets(at.frame.completed,at.frame.targets,fraction);
        const source=new XMLSerializer().serializeToString(svg),url=URL.createObjectURL(new Blob([source],{type:'image/svg+xml'})),image=new Image();
        try{image.src=url;await image.decode();ctx.fillStyle='#14352a';ctx.fillRect(0,0,1920,1080);ctx.drawImage(image,0,0,1920,1080);}finally{URL.revokeObjectURL(url);}
        const caption=manifest.captions===false?'':P.captionAt(P.captionCues(section.text),time-section.start,section.duration);
        if(caption){ctx.font='500 29px system-ui, sans-serif';const width=Math.min(1700,ctx.measureText(caption).width+40);ctx.fillStyle='#081b16';ctx.fillRect((1920-width)/2,974,width,53);ctx.fillStyle='white';ctx.textAlign='center';ctx.fillText(caption,960,1009,1660);ctx.textAlign='start';}
        await video.add(time,Math.min(1/12,manifest.duration-time));
        if(frame%48===0)await progress('rendering',Math.min(time,manifest.duration),manifest.duration);
      }
    }
    video.close();audio.close();await output.finalize();
    if(!target.buffer||target.buffer.byteLength>128*1024*1024)throw Error('The rendered video is empty or too large.');
    const inspect=new Input({source:new BlobSource(new Blob([target.buffer],{type:'video/webm'})),formats:ALL_FORMATS});
    let details;
    try{const track=await inspect.getPrimaryVideoTrack(),voice=await inspect.getPrimaryAudioTrack(),duration=await inspect.computeDuration();details={verified:!!track&&!!voice,width:track?.displayWidth,height:track?.displayHeight,audio:!!voice,duration};}finally{inspect.dispose();}
    if(!details.verified||Math.abs(details.duration-manifest.duration)>.5)throw Error('The generated file failed video verification.');
    const bytes=new Uint8Array(target.buffer),chunkSize=2*1024*1024,total=Math.ceil(bytes.length/chunkSize);
    for(let i=0;i<total;i++){await saveChunk(i,base64(bytes.subarray(i*chunkSize,Math.min(bytes.length,(i+1)*chunkSize))));await progress('saving',i+1,total);}
    return {...details,bytes:bytes.length};
  }catch(error){await output.cancel().catch(()=>{});throw error;}
};

