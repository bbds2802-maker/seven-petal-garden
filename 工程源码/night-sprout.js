// The sleepy two-tier resident in midnight-friends.png. Dimensions are in
// the same local frame as the other garden ornaments, looking towards -Z.
const {sin,cos,PI,sqrt,hypot,exp}=Math;
const tau=2*PI;

export function sprout(grid,put,hinge){
  function tier(cx,cy,cz,w,h,d,angle,top){
    const c=cos(angle),s=sin(angle);
    function point(x,y,z,palette,hue,light){
      put(cx+c*x-s*y,cy+s*x+c*y,cz+z,palette,hue,light);
    }
    grid(15,26,(t,v)=>{
      const r=sin(PI*t),y=-cos(PI*t),x=r*cos(tau*v),front=-r*sin(tau*v);
      // Diagonal washes. The crown is cooler than the lower globe, which
      // has a pool of apricot light on the left and shade under the chin.
      const hue=top?.66+.30*y-.14*x:.485+.26*y+.245*x;
      const contact=top?Math.max(0,-y):Math.max(0,y);
      point(w*x,h*y,-d*front,'pearl',hue,
        .88+.21*front-.10*x+.08*y-.21*contact**8);
    });
    // Seat each pupil directly on the curved cheek, including the one
    // almost in profile. The outer rim tucks back into the painted face.
    function eye(ex,ey,rx,ry,tilt){
      grid(4,12,(t,v)=>{
        const u=t*cos(tau*v),b=t*sin(tau*v);
        const x=ex+rx*u-tilt*ry*b,y=ey+ry*b+tilt*rx*u;
        const face=d*sqrt(Math.max(0,1-(x/w)**2-(y/h)**2));
        point(x,y,-face-.017+.034*t**6,'ink',.14+.29*b,.94);
      });
    }
    if(top){
      eye(-.005,-.041,.082,.019,-.05);
      eye(.306,-.067,.061,.018,-.045);
    }else{
      eye(-.307,.12,.064,.123,-.22);
      eye(.349,.122,.056,.114,.23);
    }
  }
  hinge(0,.025,1.065);
  tier(.025,.533,.015,.619,.557,.51,-.094,false);
  hinge(3,.025,1.065);
  tier(.044,1.382,-.007,.46,.343,.373,.201,true);

  // Revolve the stalk and its rounded pollen tip in one continuous sweep.
  // Both sections share the ring at the neck, with no exposed cylinder end.
  function pip(x,y,z,X,Y,r,neck,hue){
    const length=hypot(X-x,Y-y),dx=(X-x)/length,dy=(Y-y)/length;
    const join=Math.asin(neck/r);
    grid(12,12,(t,v)=>{
      const u=3*t,stem=u<1,b=stem?0:join+(PI-join)*(u-1)/2;
      const dist=stem?(length-r*cos(join))*u:length-r*cos(b);
      const w=stem?neck*(1+1.14*(1-u)**3-.19*sin(PI*u)):r*sin(b);
      const a=tau*v,side=cos(a),front=-sin(a);
      const color=stem?hue-.54+.21*u:hue-.33*cos(b)-.086*side*sin(b);
      const light=stem?.91+.16*front:.89+(.19*front-.14*side)*sin(b)-.12*cos(b);
      put(x+dx*dist+dy*w*side,y+dy*dist-dx*w*side,z-w*front,
        'pollen',color,light);
    });
  }
  pip(-.243,1.46,.01,-.513,1.603,.131,.076,.47);
  pip(-.183,1.548,.036,-.262,1.786,.114,.053,.20);
  pip(-.254,1.783,.036,-.379,2.043,.079,.018,.64);
  pip(.004,1.574,.094,.051,1.816,.092,.045,.86);
  pip(-.092,1.59,-.032,-.099,2.223,.137,.028,.85);

  // One connected scalloped base. Its three humps share a continuous
  // silhouette and a flat underside just below the dance floor.
  hinge(0,.025,1.065);
  grid(34,12,(t,v)=>{
    const x=-.744*cos(PI*t),edge=sin(PI*t)**.66;
    const bump=(center,width)=>exp(-(((x-center)/width)**2));
    const h=edge*(.131+.245*bump(-.642,.153)+.308*bump(.131,.246)+.069*bump(.61,.2));
    const front=-sin(tau*v),up=cos(tau*v);
    const z=-.305-.064*edge+.227*edge*sin(tau*v);
    put(x,-.027+h*(.49+.51*up),z,'petal',
      .546+.403*x+.11*edge*up,.91+.23*edge*front+.13*edge*up);
  });
}
