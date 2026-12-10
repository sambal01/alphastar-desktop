(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.AlphaProfilePhotoCrop=api;
})(typeof window==='object'?window:globalThis,function(root){
  'use strict';
  let cancelActive=null;
  const clamp=(value,min,max,fallback)=>Number.isFinite(Number(value))?Math.min(max,Math.max(min,Number(value))):fallback;
  function rectangle(width,height,{zoom=1,x=.5,y=.5}={}){
    if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('The selected image has invalid dimensions.');
    const size=Math.min(width,height)/clamp(zoom,1,3,1);
    return{x:(width-size)*clamp(x,0,1,.5),y:(height-size)*clamp(y,0,1,.5),size};
  }
  function open(image,{isCurrent=()=>true}={}){
    cancelActive?.();
    if(!isCurrent())return Promise.resolve(null);
    return new Promise((resolve,reject)=>{
      const dialog=root.document.createElement('dialog');dialog.className='profile-photo-crop-dialog';
      dialog.setAttribute('aria-labelledby','profileCropTitle');dialog.setAttribute('aria-describedby','profileCropHelp');
      dialog.innerHTML='<header><h2 id="profileCropTitle">Crop profile photo</h2></header><div class="profile-photo-crop-body"><p id="profileCropHelp">Drag the photo or adjust the controls. The circle shows how your profile photo will appear.</p><div class="profile-photo-crop-preview"><canvas width="320" height="320" aria-label="Profile photo crop preview"></canvas></div><div class="profile-photo-crop-controls"><label for="profileCropZoom">Zoom <output data-crop-zoom-value>100%</output></label><input id="profileCropZoom" data-photo-crop-zoom type="range" min="100" max="300" step="1" value="100"><label for="profileCropX">Horizontal position</label><input id="profileCropX" data-photo-crop-x type="range" min="0" max="100" step="1" value="50"><label for="profileCropY">Vertical position</label><input id="profileCropY" data-photo-crop-y type="range" min="0" max="100" step="1" value="50"></div></div><footer><button type="button" class="btn btn-secondary" data-photo-crop-cancel>Cancel</button><button type="button" class="btn" data-photo-crop-apply>Crop &amp; Save</button></footer>';
      const canvas=dialog.querySelector('canvas'),context=canvas.getContext('2d',{alpha:false});
      if(!context){reject(Error('The crop preview could not be opened.'));return;}
      const zoom=dialog.querySelector('[data-photo-crop-zoom]'),horizontal=dialog.querySelector('[data-photo-crop-x]'),vertical=dialog.querySelector('[data-photo-crop-y]');
      let finished=false,watch,drag=null;
      const currentRect=()=>rectangle(image.naturalWidth,image.naturalHeight,{zoom:Number(zoom.value)/100,x:Number(horizontal.value)/100,y:Number(vertical.value)/100});
      const finish=(result,error)=>{
        if(finished)return;finished=true;root.clearInterval(watch);
        if(cancelActive===cancel)cancelActive=null;
        if(dialog.open)dialog.close();dialog.remove();canvas.width=canvas.height=1;
        if(error)reject(error);else resolve(result);
      };
      const cancel=()=>finish(null);cancelActive=cancel;
      const draw=()=>{
        const rect=currentRect();context.fillStyle='#ffffff';context.fillRect(0,0,320,320);
        context.drawImage(image,rect.x,rect.y,rect.size,rect.size,0,0,320,320);
        dialog.querySelector('[data-crop-zoom-value]').textContent=zoom.value+'%';
        horizontal.disabled=image.naturalWidth-rect.size<.001;
        vertical.disabled=image.naturalHeight-rect.size<.001;
      };
      dialog.addEventListener('input',draw);
      dialog.querySelector('[data-photo-crop-cancel]').addEventListener('click',cancel);
      dialog.querySelector('[data-photo-crop-apply]').addEventListener('click',()=>finish(isCurrent()?currentRect():null));
      dialog.addEventListener('cancel',event=>{event.preventDefault();cancel();});
      dialog.addEventListener('close',cancel);
      dialog.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();cancel();}});
      canvas.addEventListener('pointerdown',event=>{
        if(event.button!==0)return;event.preventDefault();canvas.setPointerCapture(event.pointerId);
        drag={id:event.pointerId,x:event.clientX,y:event.clientY,rect:currentRect()};
      });
      canvas.addEventListener('pointermove',event=>{
        if(!drag||drag.id!==event.pointerId)return;
        const width=canvas.getBoundingClientRect().width,rect=drag.rect;
        const x=rect.x-(event.clientX-drag.x)*rect.size/width,y=rect.y-(event.clientY-drag.y)*rect.size/width;
        horizontal.value=String(clamp(x/(image.naturalWidth-rect.size)*100,0,100,50));
        vertical.value=String(clamp(y/(image.naturalHeight-rect.size)*100,0,100,50));draw();
      });
      canvas.addEventListener('pointerup',()=>{drag=null;});canvas.addEventListener('pointercancel',()=>{drag=null;});
      try{
        root.document.body.append(dialog);draw();dialog.showModal();zoom.focus();
        watch=root.setInterval(()=>{if(!dialog.isConnected||!isCurrent())cancel();},100);
      }catch(error){finish(null,error);}
    });
  }
  return{rectangle,open,cancel:()=>cancelActive?.()};
});
