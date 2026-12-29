// Online-only adapter. LAN retains the existing PeerJS implementation.
import {createTransport as createLANTransport} from './garage-transport.js?v=16';
import {createSocketTransport,ONLINE_SOCKET_ENDPOINT} from './online-socket.js?v=2';
export {Room,normalizeOnlineCode,createOnlineCode,networkTag,loadPeer} from './garage-transport.js?v=16';
export function createTransport(options={}){
 const local=options.local||createLANTransport(options);
 const online=options.online||createSocketTransport({endpoint:options.endpoint||ONLINE_SOCKET_ENDPOINT});
 let active=null;
 function close(){local.close();online.close();active=null}
 async function request(action,data={}){
  if(action==='host'||action==='join'||action==='rooms'){
   close();const transport=action!=='rooms'&&data.mode==='online'?online:local;active=transport;
   try{return await transport.request(action,data)}catch(e){if(active===transport){transport.close();active=null}throw e}
  }
  if(!active)throw Error('Not connected to a match.');const transport=active;
  try{return await transport.request(action,data)}finally{if(action==='leave'&&active===transport){transport.close();active=null}}
 }
 return {request,close};
}
