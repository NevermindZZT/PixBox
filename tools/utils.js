const photoshop = require('photoshop');
const app = photoshop.app;
const core = photoshop.core;

async function showAlert(msg){
  try{ await core.showAlert(String(msg)); }catch(e){
    try{ alert(String(msg)); }catch(_){}
    console.log('showAlert fallback:', msg);
  }
}

module.exports = {
  photoshop,
  app,
  core,
  showAlert
};
