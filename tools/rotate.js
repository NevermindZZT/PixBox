const { photoshop, app, core, showAlert } = require('./utils');

async function rotateSelectedLayers(angleDeg){
  if(!app.activeDocument){ await showAlert('未打开文档'); return; }
  if(!Number.isFinite(angleDeg)){ await showAlert('请输入有效角度'); return; }

  await core.executeAsModal(async ()=>{
    const layers = app.activeDocument.activeLayers;
    if(!layers || layers.length===0){ await showAlert('请先选择一个或多个图层'); return; }

    const errors = [];
    const doc = app.activeDocument;
    const origSelection = doc ? Array.from(doc.activeLayers) : null;

    try{
      for(const layer of layers){
        try{
          // isolate selection to this layer to avoid applying transform to all selected
          try{ if(doc) doc.activeLayers = [layer]; }catch(e){ /* best-effort */ }

          if(typeof layer.rotate === 'function'){
            try{
              const anchorPos = require('photoshop').constants.AnchorPosition;
              await layer.rotate(angleDeg, anchorPos.MIDDLECENTER);
              console.log && console.log('rotate applied', { layer: layer.name || layer.id, angleDeg });
            }catch(e){
              console.error('layer.rotate failed', layer.name || layer.id, String(e));
              errors.push({ layer: layer.name || layer.id, error: String(e) });
            }
          }else{
            errors.push({ layer: layer.name || layer.id, error: 'layer.rotate not available' });
          }

        }catch(err){
          console.error('rotate layer failed', err);
          errors.push({ layer: layer.name || layer.id, error: String(err) });
        }
      }
    }finally{
      // restore selection
      try{ if(doc && origSelection) doc.activeLayers = origSelection; }catch(e){ }
    }

    if(errors.length>0){ await showAlert('部分图层旋转失败，查看控制台获取详情。'); console.log('rotate errors:', errors); }
  }, { commandName: 'PixBox: Rotate Layers' });
}

async function randomRotateSelectedLayers(minDeg, maxDeg){
  if(!app.activeDocument){ await showAlert('未打开文档'); return; }
  if(!Number.isFinite(minDeg) || !Number.isFinite(maxDeg) || minDeg>maxDeg){ await showAlert('请输入有效的最小/最大角度范围'); return; }

  await core.executeAsModal(async ()=>{
    const layers = app.activeDocument.activeLayers;
    if(!layers || layers.length===0){ await showAlert('请先选择一个或多个图层'); return; }

    const errors = [];
    const doc = app.activeDocument;
    const origSelection = doc ? Array.from(doc.activeLayers) : null;

    try{
      for(const layer of layers){
        try{
          // per-layer random angle
          let frac = Math.random();
          try{
            if(typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function'){
              const arr = new Uint32Array(1);
              crypto.getRandomValues(arr);
              frac = arr[0] / 0xFFFFFFFF;
            }
          }catch(e){}
          const angle = minDeg + frac * (maxDeg - minDeg);
          console.log && console.log('random rotate target', { layer: layer.name || layer.id, angle, frac });

          try{ if(doc) doc.activeLayers = [layer]; }catch(e){ }

          if(typeof layer.rotate === 'function'){
            try{
              const anchorPos = require('photoshop').constants.AnchorPosition;
              await layer.rotate(angle, anchorPos.MIDDLECENTER);
              console.log && console.log('random rotate applied', { layer: layer.name || layer.id, angle });
            }catch(e){ console.error('layer.rotate failed', layer.name || layer.id, String(e)); errors.push({ layer: layer.name || layer.id, error: String(e) }); }
          }else{
            errors.push({ layer: layer.name || layer.id, error: 'layer.rotate not available' });
          }

        }catch(err){ console.error('random rotate layer failed', err); errors.push({ layer: layer.name || layer.id, error: String(err) }); }
      }
    }finally{
      try{ if(doc && origSelection) doc.activeLayers = origSelection; }catch(e){ }
    }

    if(errors.length>0){ await showAlert('部分图层随机旋转失败，查看控制台获取详情。'); console.log('random rotate errors:', errors); }
  }, { commandName: 'PixBox: Random Rotate Layers' });
}

module.exports = { rotateSelectedLayers, randomRotateSelectedLayers };
