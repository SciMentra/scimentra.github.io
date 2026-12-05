import {VideoError} from './video-jobs.mjs';

export async function renderSavedVideo(job,secret,callbacks,env){
  if(!env.VIDEO_BROWSER)throw new VideoError(503,'Background video rendering is not configured.');
  const {default:puppeteer}=await import('@cloudflare/puppeteer');
  let browser,timer;const abort=()=>{if(browser)browser.close().catch(()=>{});};
  try{
    browser=await puppeteer.launch(env.VIDEO_BROWSER,{keep_alive:600000});
    if(callbacks.signal?.aborted)throw new VideoError(409,'Video creation was cancelled.');
    callbacks.signal?.addEventListener('abort',abort,{once:true});timer=setTimeout(abort,8*60000);
    const page=await browser.newPage();await page.setViewport({width:1920,height:1080});
    await page.exposeFunction('reportVideoProgress',callbacks.progress);
    await page.exposeFunction('saveVideoChunk',callbacks.chunk);
    const origin=env.VIDEO_ASSET_ORIGIN||'https://scimentra.github.io';
    await page.goto(origin+'/scimentra-video-renderer.html',{waitUntil:'networkidle0',timeout:30000});
    const result=await page.evaluate(async({manifest,id,secret,endpoint})=>{
      if(!window.SciMentraRenderVideo)throw Error('The video renderer is not available.');
      return window.SciMentraRenderVideo({manifest,audioURL:i=>endpoint+'/videos/'+id+'/audio/'+i+'?token='+secret,progress:window.reportVideoProgress,saveChunk:window.saveVideoChunk});
    },{manifest:job.manifest,id:job.id,secret,endpoint:env.VIDEO_PUBLIC_ENDPOINT||'https://scimentra-teacher-mentor.messiahsastry20.workers.dev'});
    if(!result?.verified||result.width!==1920||result.height!==1080||!result.audio||Math.abs(result.duration-job.manifest.duration)>.5)throw new VideoError(502,'The rendered video did not pass playback checks.');
    return result;
  }catch(error){
    if(error instanceof VideoError)throw error;
    const limited=error.status===429||/429|time limit exceeded|browser.*limit/i.test(error.message||'');
    throw new VideoError(limited?429:503,limited?'The current hosting limit for video creation was reached. Completed narration is saved; retry later.':'Video rendering could not finish. Retry to continue from saved narration.');
  }finally{clearTimeout(timer);callbacks.signal?.removeEventListener('abort',abort);if(browser)await browser.close().catch(()=>{});}
}
