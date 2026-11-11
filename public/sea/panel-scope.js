/** A panel transition invalidates presentation work started by its predecessor. */
export function createPanelScope() {
  let generation=0,currentName=null,currentId=null;
  return {
    advance(name,id=null) { generation++;currentName=name;currentId=id; },
    capture() {
      const origin=generation,name=currentName,id=currentId;
      return ()=>name!==null&&generation===origin&&currentName===name&&Object.is(currentId,id);
    },
  };
}
