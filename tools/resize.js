const { photoshop, app, core, showAlert } = require('./utils');

async function resizeSelectedLayers(mode, valuePx){
  console.log('resizeSelectedLayers start', { mode, valuePx });
  if(!app.activeDocument){ await showAlert('未打开文档'); return; }
  if(valuePx<=0){ await showAlert('请输入有效尺寸'); return; }

  await core.executeAsModal(async ()=>{
    const layers = app.activeDocument.activeLayers;
    if(!layers || layers.length===0){ await showAlert('请先选择一个或多个图层'); return; }

    const errors = [];
    const pick = v => (v && (v._value !== undefined ? v._value : v.value) !== undefined) ? Number(v._value !== undefined ? v._value : v.value) : undefined;

    // Quick mode threshold: prefer DOM operations and avoid batchPlay when selection is large
    const QUICK_THRESHOLD = 20;
    const quickMode = layers.length > QUICK_THRESHOLD;
    if(quickMode) console.log('resize: quickMode enabled (DOM-first) for large selection', { count: layers.length });

    const sleep = ms => new Promise(r => setTimeout(r, ms));

    const doc = app.activeDocument;
    const origSelection = doc ? Array.from(doc.activeLayers) : null;

    try{
      for(const layer of layers){
        try{
        // read bounds robustly (UnitValue or numeric)
        let left, top, right, bottom;
        try{
          if(layer && layer.bounds){
            if(typeof layer.bounds.left === 'number'){
              left = layer.bounds.left; top = layer.bounds.top; right = layer.bounds.right; bottom = layer.bounds.bottom;
            }else if(layer.bounds.left && typeof layer.bounds.left.value === 'number'){
              left = layer.bounds.left.value; top = layer.bounds.top.value; right = layer.bounds.right.value; bottom = layer.bounds.bottom.value;
            }
          }
        }catch(e){ /* ignore */ }

        if(!(Number.isFinite(left) && Number.isFinite(top) && Number.isFinite(right) && Number.isFinite(bottom))){
          if(!quickMode){
            try{
              const getResp = await photoshop.action.batchPlay([
                { _obj: 'get', _target: [{ _ref: 'layer', _id: layer._id || layer.id }] }
              ], {synchronousExecution: true});
              const b = getResp && getResp[0] && getResp[0].bounds;
              if(b){ left = pick(b.left); top = pick(b.top); right = pick(b.right); bottom = pick(b.bottom); }
            }catch(e){ console.warn('failed to read bounds for resize', e); }
          }else{
            // Skip layer in quick mode if bounds cannot be read from DOM
            errors.push({layer: layer.name || layer.id, error: 'missing DOM bounds in quick mode'});
            continue;
          }
        }

        const lw = (Number.isFinite(right) && Number.isFinite(left)) ? right - left : NaN;
        const lh = (Number.isFinite(bottom) && Number.isFinite(top)) ? bottom - top : NaN;
        if(lw===0 || lh===0) continue;

        const scalePercent = (mode === 'width') ? (valuePx / lw) * 100 : (valuePx / lh) * 100;
        if(!Number.isFinite(scalePercent) || scalePercent <= 0){
          errors.push({layer: layer.name || layer.id, error: 'invalid scale', scalePercent});
          continue;
        }

        // Prefer DOM scale
        let did = false;
        // Ensure only this layer is selected when using DOM scale, otherwise layer.scale
        // may apply to all active layers. We'll restore selection after loop.
        try{ if(doc) doc.activeLayers = [layer]; }catch(e){ /* best-effort */ }
        if(typeof layer.scale === 'function'){
          try{
            const anchorPos = require('photoshop').constants.AnchorPosition;
            await layer.scale(scalePercent, scalePercent, anchorPos.MIDDLECENTER);
            did = true;
          }catch(e){
            console.warn('layer.scale failed, will fallback if allowed', layer.name || layer.id, String(e));
          }
        }

        if(!did){
          if(quickMode){
            // avoid expensive batchPlay per-layer when in quick mode
            errors.push({layer: layer.name || layer.id, error: 'skipped batchPlay in quick mode'});
            continue;
          }
          // fallback to batchPlay for this layer
          try{
            await photoshop.action.batchPlay([
              {
                _obj: 'transform',
                _target: [{_ref: 'layer', _id: layer._id || layer.id}],
                horizontalScale: { _unit: 'percentUnit', _value: scalePercent },
                verticalScale: { _unit: 'percentUnit', _value: scalePercent }
              }
            ], {synchronousExecution: true});
          }catch(bpErr){
            console.error('batchPlay transform failed', String(bpErr));
            errors.push({layer: layer.name || layer.id, error: String(bpErr)});
          }
        }

        // yield occasionally to reduce jank on very large selections
        if(quickMode && Math.random() < 0.02) await sleep(8);
      }catch(err){
        console.error('resize layer failed', err);
        errors.push({layer: layer.name || layer.id, error: String(err)});
      }
    }
    }finally{
      // restore original selection
      try{ if(doc && origSelection) doc.activeLayers = origSelection; }catch(e){ /* ignore */ }
    }
    if(errors.length>0){
      await showAlert('部分图层缩放失败，查看控制台或贴给我错误信息。');
      console.log('resize errors:', errors);
    }
  }, {commandName: 'PixBox: Resize Layers'});
}

module.exports = { resizeSelectedLayers };
async function randomizeResizeSelectedLayers(mode, minPx, maxPx){
  if(!app.activeDocument){ await showAlert('未打开文档'); return; }
  if(!Number.isFinite(minPx) || !Number.isFinite(maxPx) || minPx <=0 || maxPx <=0 || minPx>maxPx){
    await showAlert('请提供有效的最小和最大像素值（min <= max，且 > 0）');
    return;
  }

  // reuse logic similar to resizeSelectedLayers but choose per-layer random target
  await core.executeAsModal(async ()=>{
    const layers = app.activeDocument.activeLayers;
    if(!layers || layers.length===0){ await showAlert('请先选择一个或多个图层'); return; }

    const errors = [];
    const pick = v => (v && (v._value !== undefined ? v._value : v.value) !== undefined) ? Number(v._value !== undefined ? v._value : v.value) : undefined;
    const QUICK_THRESHOLD = 50;
    const quickMode = layers.length > QUICK_THRESHOLD;
    if(quickMode) console.log('random resize: quickMode enabled', { count: layers.length });
    const sleep = ms => new Promise(r => setTimeout(r, ms));

    const doc = app.activeDocument;
    const origSelection = doc ? Array.from(doc.activeLayers) : null;

    try{
      for(const layer of layers){
        try{
        let left, top, right, bottom;
        try{
          if(layer && layer.bounds){
            if(typeof layer.bounds.left === 'number'){
              left = layer.bounds.left; top = layer.bounds.top; right = layer.bounds.right; bottom = layer.bounds.bottom;
            }else if(layer.bounds.left && typeof layer.bounds.left.value === 'number'){
              left = layer.bounds.left.value; top = layer.bounds.top.value; right = layer.bounds.right.value; bottom = layer.bounds.bottom.value;
            }
          }
        }catch(e){ }

        if(!(Number.isFinite(left) && Number.isFinite(top) && Number.isFinite(right) && Number.isFinite(bottom))){
          if(!quickMode){
            try{
              const getResp = await photoshop.action.batchPlay([
                { _obj: 'get', _target: [{ _ref: 'layer', _id: layer._id || layer.id }] }
              ], {synchronousExecution: true});
              const b = getResp && getResp[0] && getResp[0].bounds;
              if(b){ left = pick(b.left); top = pick(b.top); right = pick(b.right); bottom = pick(b.bottom); }
            }catch(e){ console.warn('failed to read bounds for random resize', e); }
          }else{
            errors.push({layer: layer.name || layer.id, error: 'missing DOM bounds in quick mode'});
            continue;
          }
        }

        const lw = (Number.isFinite(right) && Number.isFinite(left)) ? right - left : NaN;
        const lh = (Number.isFinite(bottom) && Number.isFinite(top)) ? bottom - top : NaN;
        if(lw===0 || lh===0) continue;

        // choose random target pixel in range — use crypto RNG when available to avoid any engine determinism
        let randFraction = Math.random();
        try{
          if(typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function'){
            const arr = new Uint32Array(1);
            crypto.getRandomValues(arr);
            // divide by 0xFFFFFFFF to get [0,1]
            randFraction = arr[0] / 0xFFFFFFFF;
          }
        }catch(e){ /* ignore and fall back to Math.random() */ }
        const targetPx = Math.round(minPx + randFraction * (maxPx - minPx));
        console.log && console.log('random resize target', { layer: layer.name || layer.id, targetPx, randFraction });
        const scalePercent = (mode === 'width') ? (targetPx / lw) * 100 : (targetPx / lh) * 100;
        if(!Number.isFinite(scalePercent) || scalePercent <= 0){
          errors.push({layer: layer.name || layer.id, error: 'invalid scale', scalePercent});
          continue;
        }

        // Log planned operation for this layer
        try{ console.log && console.log('random resize plan', { layer: layer.name || layer.id, lw, lh, targetPx, scalePercent, quickMode }); }catch(e){ }

        // Ensure only this layer is selected when using DOM scale
        try{ if(doc) doc.activeLayers = [layer]; }catch(e){ /* best-effort */ }

        let applied = false;
        if(typeof layer.scale === 'function'){
          let anchorPos = require('photoshop').constants.AnchorPosition
          try{ await layer.scale(scalePercent, scalePercent, anchorPos.MIDDLECENTER); applied = true; console.log && console.log('layer.scale applied', { layer: layer.name || layer.id, scalePercent }); }catch(e){ console.warn('layer.scale failed for random resize', String(e)); }
        }
        if(!applied){
          if(quickMode){ errors.push({layer: layer.name || layer.id, error:'skipped batchPlay in quick mode'}); continue; }
          try{
            await photoshop.action.batchPlay([
              {
                _obj: 'transform',
                _target: [{_ref: 'layer', _id: layer._id || layer.id}],
                horizontalScale: { _unit: 'percentUnit', _value: scalePercent },
                verticalScale: { _unit: 'percentUnit', _value: scalePercent }
              }
            ], {synchronousExecution: true});
            console.log && console.log('batchPlay transform applied', { layer: layer.name || layer.id, scalePercent });
          }catch(bpErr){ console.error('batchPlay random transform failed', String(bpErr)); errors.push({layer: layer.name || layer.id, error: String(bpErr)}); }
        }

        // Read back bounds after scaling to verify effect (avoid heavy batchPlay in quickMode)
        try{
          let newLeft, newTop, newRight, newBottom;
          if(layer && layer.bounds){
            if(typeof layer.bounds.left === 'number'){
              newLeft = layer.bounds.left; newTop = layer.bounds.top; newRight = layer.bounds.right; newBottom = layer.bounds.bottom;
            }else if(layer.bounds.left && typeof layer.bounds.left.value === 'number'){
              newLeft = layer.bounds.left.value; newTop = layer.bounds.top.value; newRight = layer.bounds.right.value; newBottom = layer.bounds.bottom.value;
            }
          }
          if(!(Number.isFinite(newLeft) && Number.isFinite(newTop) && Number.isFinite(newRight) && Number.isFinite(newBottom))){
            if(!quickMode){
              try{
                const getResp2 = await photoshop.action.batchPlay([
                  { _obj: 'get', _target: [{ _ref: 'layer', _id: layer._id || layer.id }] }
                ], {synchronousExecution: true});
                const b2 = getResp2 && getResp2[0] && getResp2[0].bounds;
                if(b2){ newLeft = pick(b2.left); newTop = pick(b2.top); newRight = pick(b2.right); newBottom = pick(b2.bottom); }
              }catch(e){ /* ignore */ }
            }
          }
          if(Number.isFinite(newLeft) && Number.isFinite(newRight)){
            const newW = newRight - newLeft;
            const newH = Number.isFinite(newTop) && Number.isFinite(newBottom) ? newBottom - newTop : undefined;
            console.log && console.log('random resize result', { layer: layer.name || layer.id, newW, newH });
          }
        }catch(e){ /* ignore post-check errors */ }

        if(quickMode && Math.random() < 0.02) await sleep(8);
        }catch(err){ console.error('random resize layer failed', err); errors.push({layer: layer.name || layer.id, error: String(err)}); }
      }
    }finally{
      try{ if(doc && origSelection) doc.activeLayers = origSelection; }catch(e){ }
    }

    if(errors.length>0){ await showAlert('部分图层随机缩放失败，查看控制台获取详情。'); console.log('randomize resize errors:', errors); }
  }, {commandName: 'PixBox: Random Resize Layers'});
}

module.exports = { resizeSelectedLayers, randomizeResizeSelectedLayers };
