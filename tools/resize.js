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
          // fallback to batchPlay get
          try{
            const getResp = await photoshop.action.batchPlay([
              { _obj: 'get', _target: [{ _ref: 'layer', _id: layer._id || layer.id }] }
            ], {synchronousExecution: true});
            const b = getResp && getResp[0] && getResp[0].bounds;
            if(b){ left = pick(b.left); top = pick(b.top); right = pick(b.right); bottom = pick(b.bottom); }
          }catch(e){ console.warn('failed to read bounds for resize', e); }
        }

        const lw = (Number.isFinite(right) && Number.isFinite(left)) ? right - left : NaN;
        const lh = (Number.isFinite(bottom) && Number.isFinite(top)) ? bottom - top : NaN;

        if(lw===0 || lh===0) continue;

        // compute percent scale (Photoshop batchPlay expects percent values)
        const scalePercent = (mode === 'width') ? (valuePx / lw) * 100 : (valuePx / lh) * 100;
        if(!Number.isFinite(scalePercent) || scalePercent <= 0){
          console.warn('computed scale invalid, skipping', { scalePercent, mode, valuePx, lw, lh });
          errors.push({layer: layer.name || layer.id, error: 'invalid scale', scalePercent});
          continue;
        }

        // log per-layer computation
        console.log('resize plan', { layer: layer.name || layer.id, lw, lh, scalePercent, mode });

        // Prefer DOM API `layer.scale` (documented). Use batchPlay only as fallback.
        let scaled = false;
        try{
          if(typeof layer.scale === 'function'){
            console.log('attempting DOM layer.scale', { layer: layer.name || layer.id, scalePercent });
            await layer.scale(scalePercent, scalePercent);
            scaled = true;
            console.log('DOM layer.scale succeeded', { layer: layer.name || layer.id });
          }
        }catch(domErr){
          console.warn('DOM layer.scale failed', String(domErr));
        }

        if(!scaled){
          try{
            console.log('attempting batchPlay transform', { layer: layer.name || layer.id, scalePercent });
            const resp = await photoshop.action.batchPlay([
              {
                _obj: 'transform',
                _target: [{_ref: 'layer', _id: layer._id || layer.id}],
                horizontalScale: { _unit: 'percentUnit', _value: scalePercent },
                verticalScale: { _unit: 'percentUnit', _value: scalePercent }
              }
            ], {synchronousExecution: true});
            console.log('batchPlay transform response', resp);
          }catch(bpErr){
            console.error('batchPlay transform failed', String(bpErr));
            errors.push({layer: layer.name || layer.id, error: String(bpErr)});
          }
        }

      }catch(err){
        console.error('resize layer failed', err);
        errors.push({layer: layer.name || layer.id, error: String(err)});
      }
    }
    if(errors.length>0){
      await showAlert('部分图层缩放失败，查看控制台或贴给我错误信息。');
      console.log('resize errors:', errors);
    }
  }, {commandName: 'PixBox: Resize Layers'});
}

module.exports = { resizeSelectedLayers };
