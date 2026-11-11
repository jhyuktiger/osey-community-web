import { sampleSkippingReplay, skippingImpactPoints } from './skipping-rules.js';

const WIDTH = 360;
const HEIGHT = 92;

/** A local replay in the card. It never sends a throw event to the world. */
export function createSkippingChallengeReplay(canvas, target) {
  let frame = null;
  function stop() {
    if (frame !== null) target.cancelAnimationFrame(frame);
    frame = null;
  }
  function play(throwRecord, onFinish) {
    stop();
    const context = canvas.getContext?.('2d');
    if (!context) return false;
    const ratio = Math.min(target.devicePixelRatio || 1, 2);
    canvas.width = WIDTH * ratio;
    canvas.height = HEIGHT * ratio;
    context.scale(ratio, ratio);

    const project = point => {
      const across = point.x - throwRecord.spot.x;
      const out = throwRecord.spot.z - point.z;
      return { x: 20 + out * 7.7 + across * 1.3, y: 61 - point.y * 53 + across * 1.4 };
    };
    const impacts = skippingImpactPoints(throwRecord).map(point => ({
      ...project({ ...point, y: .025 }), age: point.age,
    }));
    const path = Array.from({ length: 121 }, (_, index) => {
      const age = index / 120 * throwRecord.duration;
      const point = sampleSkippingReplay(throwRecord, age);
      return { ...project(point), age, visible: point.visible };
    }).filter(point => point.visible);

    function draw(age) {
      context.clearRect(0, 0, WIDTH, HEIGHT);
      context.beginPath();
      for (const [index, point] of path.entries()) {
        if (point.age > age) break;
        if (index === 0) context.moveTo(point.x, point.y);
        else context.lineTo(point.x, point.y);
      }
      context.lineWidth = 1.5;
      context.strokeStyle = '#a6d8f2';
      context.stroke();
      for (const impact of impacts) {
        if (impact.age > age) break;
        const pulse = Math.max(0, 1 - (age - impact.age) * 1.8);
        context.beginPath();
        context.ellipse(impact.x, impact.y, 3 + 10 * (1 - pulse), 1.3 + 2.5 * (1 - pulse), 0, 0, Math.PI * 2);
        context.strokeStyle = `rgba(151,221,246,${.32 + pulse * .55})`;
        context.stroke();
      }
      const current = sampleSkippingReplay(throwRecord, age);
      if (!current.visible) return;
      const point = project(current);
      context.beginPath();
      context.arc(point.x, point.y, 3.1, 0, Math.PI * 2);
      context.fillStyle = '#ffe2a0';
      context.fill();
    }

    if (!target.requestAnimationFrame || target.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      draw(throwRecord.duration);
      onFinish();
      return true;
    }
    let start;
    function tick(time) {
      frame = null;
      start ??= time;
      const age = Math.min(throwRecord.duration, (time - start) / 1000);
      draw(age);
      if (age < throwRecord.duration) frame = target.requestAnimationFrame(tick);
      else onFinish();
    }
    frame = target.requestAnimationFrame(tick);
    return true;
  }
  return { play, stop };
}
