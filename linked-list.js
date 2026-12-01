/* TimeSphere's genuine data structure: a doubly linked list.
   The browser UI reads from this list; it is not a decorative demonstration. */
class EventNode {
  constructor(event){this.event=event;this.prev=null;this.next=null;}
}
class EventLinkedList {
  constructor(){this.head=null;this.tail=null;this.length=0;}
  append(event){
    const node=new EventNode(event);
    if(!this.head){this.head=this.tail=node;}
    else{node.prev=this.tail;this.tail.next=node;this.tail=node;}
    this.length++;return node;
  }
  findById(id){let cur=this.head;while(cur){if(cur.event.id===id)return cur;cur=cur.next;}return null;}
  remove(id){
    const node=this.findById(id);if(!node)return false;
    if(node.prev)node.prev.next=node.next;else this.head=node.next;
    if(node.next)node.next.prev=node.prev;else this.tail=node.prev;
    node.prev=node.next=null;this.length--;return true;
  }
  update(id,patch){const node=this.findById(id);if(!node)return false;node.event={...node.event,...patch};return true;}
  toArray(direction='forward'){
    const out=[];let cur=direction==='backward'?this.tail:this.head;
    while(cur){out.push(cur.event);cur=direction==='backward'?cur.prev:cur.next;}return out;
  }
  rebuildSorted(items){
    this.head=this.tail=null;this.length=0;
    [...items].sort((a,b)=>(a.date+'T'+(a.time||'00:00')).localeCompare(b.date+'T'+(b.time||'00:00'))).forEach(x=>this.append(x));
  }
  get size(){return this.length;}
}
window.EventLinkedList=EventLinkedList;
