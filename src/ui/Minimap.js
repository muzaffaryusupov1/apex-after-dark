export function createMinimap(canvas, track) {
  const ctx = canvas.getContext('2d');
  const size = 150;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = canvas.height = size * ratio;
  const xs = track.samples.map((s) => s.x);
  const zs = track.samples.map((s) => s.z);
  const minX = Math.min(...xs);
  const minZ = Math.min(...zs);
  const spanX = Math.max(...xs) - minX;
  const spanZ = Math.max(...zs) - minZ;
  const scale = (size - 24) / Math.max(spanX, spanZ);
  const toMap = (x, z) => [
    (x - minX - spanX / 2) * scale + size / 2,
    (z - minZ - spanZ / 2) * scale + size / 2
  ];

  const outline = new Path2D();
  track.samples.forEach((sample) => outline.lineTo(...toMap(sample.x, sample.z)));
  outline.closePath();
  const dot = (x, z, radius, color) => {
    ctx.beginPath();
    ctx.arc(...toMap(x, z), radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };

  return {
    draw(player, rivals) {
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#071019cc';
      ctx.lineWidth = 8;
      ctx.stroke(outline);
      ctx.strokeStyle = '#e6edf0';
      ctx.lineWidth = 3;
      ctx.stroke(outline);
      dot(track.samples[0].x, track.samples[0].z, 3, '#eab66d');
      for (const rival of rivals) dot(rival.x, rival.z, 3.5, '#ff5a4d');
      dot(player.x, player.z, 5, '#0b1724');
      dot(player.x, player.z, 4, '#43d3f0');
    }
  };
}
