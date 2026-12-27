<script lang="ts">
  // A sum in dollars. The field is as wide as what is typed into it, so no digit is ever cut off.
  let { value = $bindable(), label, placeholder = '', over = false }: { value: number | null; label: string; placeholder?: string; over?: boolean } = $props();

  let typed = $state(value === null ? '' : String(value));

  /** Digits, one point and two digits after it. Six in front are enough to see that it is too much. */
  function tidy(raw: string): string {
    // Pasted words or powers are no sum. Written the European way, 1.250,50 is still one, and so is 12.345.678.
    raw = raw.replace(/^\s*US(?=\s*\$)|\s*(USD|dollars?)\s*$/i, '');
    if (/[^\d.,$\s-]/.test(raw)) return typed;
    if (/\.\d{3}[.,]/.test(raw)) raw = raw.replace(/\./g, '').replace(',', '.');
    const [whole = '', ...rest] = raw.replace(/[^\d.]/g, '').split('.');
    const dollars = whole.replace(/^0+(?=\d)/, '').slice(0, 6);
    return rest.length ? `${dollars || '0'}.${rest.join('').slice(0, 2)}` : dollars;
  }
</script>

<label class={{ over }}><span>$</span><input
    type="text"
    inputmode="decimal"
    autocomplete="off"
    {placeholder}
    aria-label={label}
    aria-invalid={over}
    style:width="{Math.max(2, (typed || placeholder).length)}ch"
    bind:value={() => typed, (raw) => { typed = tidy(raw); value = typed ? Number(typed) : null; }}
  /></label>

<style>
  label { display: inline-flex; align-items: baseline; border-bottom: 1px solid var(--line-strong); font-variant-numeric: lining-nums tabular-nums; }
  label:focus-within { border-color: var(--ink); }
  .over, .over:focus-within { border-color: var(--stop); }
  /* A little room behind the last digit, for the cursor. */
  input { box-sizing: content-box; min-width: 0; padding: 0 0.12em 0 0; border: 0; background: none; outline: none; letter-spacing: inherit; }
</style>
