<script lang="ts">
  import qrcode from 'qrcode-generator';

  let { text, label }: { text: string; label: string } = $props();
  const code = $derived.by(() => {
    const made = qrcode(0, 'L');
    made.addData(text);
    made.make();
    const size = made.getModuleCount();
    let path = '';
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (made.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
    return { size, path };
  });
</script>

<svg viewBox="-3 -3 {code.size + 6} {code.size + 6}" role="img" aria-label={label} shape-rendering="crispEdges">
  <rect x="-3" y="-3" width="100%" height="100%" fill="#f3ead9" /><path d={code.path} fill="#1b1714" />
</svg>

<style>
  svg { display: block; width: 100%; border-radius: 6px; }
</style>
