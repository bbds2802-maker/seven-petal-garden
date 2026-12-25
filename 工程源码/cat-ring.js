import {CanvasTexture} from 'three';

// Five distinct silhouettes in a 600-unit square, centered on the clearing.
// The eye cutouts expose the original ground.
export function catRing(danceFloor=false){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=danceFloor?1024:768;
  const ctx=canvas.getContext('2d');
  ctx.scale(canvas.width/600,canvas.height/600);
  if(!danceFloor)ctx.translate(-113,-218);
  // Lay out the five original poses twice around the larger player circle.
  // The anchors follow each cat's spine, so the faces stay outside the HUD.
  const anchors=[[335,321,-25],[590,392,37],[624,620,118],[370,715,192],[202,553,281]];
  let index=0;
  function cat(...pose){
    if(!danceFloor)return paint(...pose);
    const [x,y,angle]=anchors[index];
    for(const side of [0,Math.PI]){
      ctx.save();
      ctx.translate(300,300);
      ctx.rotate(side+index*Math.PI/5-Math.PI/24);
      ctx.translate(0,-232);
      ctx.scale(.48,-.56);
      ctx.rotate(-angle*Math.PI/180);
      ctx.translate(-x,-y);
      paint(...pose);
      ctx.restore();
    }
    index++;
  }
  function paint(fromX,fromY,toX,toY,outline,eyes){
    if(danceFloor){
      ctx.fillStyle='#89677e';
    }else{
      const ink=ctx.createLinearGradient(fromX,fromY,toX,toY);
      ink.addColorStop(0,'rgba(0,0,0,.38)');
      ink.addColorStop(.58,'rgba(0,0,0,.74)');
      ink.addColorStop(1,'black');
      ctx.fillStyle=ink;
    }
    ctx.fill(new Path2D(outline));
    ctx.globalCompositeOperation='destination-out';
    for(const [x,y,rx,ry,turn] of eyes){
      ctx.beginPath();ctx.ellipse(x,y,rx,ry,turn,0,Math.PI*2);
      ctx.fillStyle='black';ctx.fill();
    }
    ctx.globalCompositeOperation='source-over';
  }

  cat(246,390,393,291,`
    M265 333 Q240 365 225 369 C211 373 211 359 224 340
    C247 294 296 258 351 261 C371 264 384 248 419 259
    L448 265 C459 268 455 282 444 280 L407 275 Q423 287 426 301
    L451 304 C465 306 460 321 450 320 L420 317 Q414 328 399 331
    L380 346 L378 322 L359 318 Q339 329 319 340
    C307 351 294 389 280 398 Q266 405 269 388 L278 343
    C258 375 249 415 289 439 Q297 445 287 446 C239 435 239 375 265 333 Z`,
    [[400,294,9,6,.21],[410,314,4.5,7,.76]]);

  cat(505,306,635,446,`
    M561 343 C533 321 500 314 466 330 Q451 336 458 325
    C480 304 525 303 560 331 Q552 315 537 302 C530 294 538 287 548 292
    C609 314 654 339 662 387 C666 402 687 401 690 437
    L693 459 C695 473 680 474 676 462 L665 432 L671 483
    L650 473 L622 475 L602 486 L608 443 Q576 427 595 401
    C560 394 541 374 514 354 C504 346 512 335 523 338 L564 353 Z`,
    [[625,453,6.5,9.5,.16],[648,452,6.5,9.5,-.13]]);

  cat(657,538,572,672,`
    M632 567 C629 530 649 497 677 485 Q689 481 682 492
    C656 513 644 541 649 568 Q664 565 666 544 C670 528 685 541 686 559
    C682 595 704 633 666 669 Q639 702 598 717 Q586 726 577 739
    C563 753 556 741 567 720 L585 695 Q562 699 550 687
    Q534 697 518 704 C503 713 501 694 515 687 L545 671
    Q546 653 557 642 L556 624 L574 635 L585 634 L596 612 L606 625
    Q617 629 616 614 C602 598 602 575 601 554 C601 540 613 535 620 548 Z`,
    [[554,660,3.7,10,.3],[575,662,7.5,13,.29]]);

  cat(469,718,314,691,`
    M447 689 C464 675 451 635 409 639 Q394 638 406 628
    C443 618 479 650 466 689 Q505 687 490 703 Q449 721 449 743
    C453 757 493 747 493 762 Q494 772 473 772
    C418 775 379 794 318 757 L274 742 L250 740 C236 739 237 722 254 723
    Q275 724 288 720 C269 704 235 674 248 666
    C258 661 267 684 292 693 Q292 681 305 672
    L320 649 L333 665 L355 680 L377 684 L358 700 L359 705
    L384 711 Q413 693 447 689 Z`,
    [[311,684,4.3,10,.45],[330,694,6.3,11,.83]]);

  cat(193,635,219,462,`
    M169 594 C173 616 191 645 174 649 C154 652 130 586 135 541
    Q144 474 188 454 Q186 436 192 416 L211 431 L226 428 L242 411
    L246 436 Q268 463 245 481 C260 499 286 539 270 542
    C257 547 248 507 230 509 Q225 510 224 514 C244 544 223 545 213 535
    L204 526 C218 555 238 613 231 625 Q225 639 192 592
    C200 632 222 661 239 682 Q247 697 231 689 Q185 651 175 594 Z`,
    [[220,457,7.8,11.2,-.31],[243,451,4.8,10,-.12]]);

  const map=new CanvasTexture(canvas);
  map.premultiplyAlpha=danceFloor;
  map.flipY=false;
  return map;
}
