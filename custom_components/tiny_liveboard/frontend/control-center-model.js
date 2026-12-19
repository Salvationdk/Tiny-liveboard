// Consume only the server-authorized device list and board read model.
export function controlCenterModel(devices, model){
  const screens=new Map();
  for(const row of Array.isArray(devices)?devices:[]){
    if(!row||typeof row.device!=="string"||!row.device||screens.has(row.device))continue;
    const active=model.profiles.get(row.profile);
    const assigned=model.devices.get(row.device);
    screens.set(row.device,{device:row.device,name:typeof row.name==="string"&&row.name?row.name:row.device,
      online:row.online===true,primary:row.primary===true,
      active:row.online===true&&active?{...active}:null,
      assigned:assigned?{...assigned}:null});
  }
  const rows=[...screens.values()].sort((a,b)=>a.name.localeCompare(b.name,"da")||a.device.localeCompare(b.device));
  const online=rows.filter(row=>row.online).length;
  return {rows,online,offline:rows.length-online,total:rows.length};
}
