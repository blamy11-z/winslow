// A reminder for the day, as a calendar file. The site has no server that could send one.
const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '');
const plain = (text: string) => text.replace(/[\\;,]/g, (letter) => '\\' + letter).replace(/\n/g, '\\n');

export function calendarFile(id: number, title: string, url: string, at: number): string {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Winslow//Letters//EN', 'BEGIN:VEVENT', `UID:letter-${id}-${stamp(at)}@winslow`, `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(at)}`, `DTEND:${stamp(at + 1_800_000)}`, `SUMMARY:${plain(title)}`, `DESCRIPTION:${plain(url)}`, `URL:${url}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', `DESCRIPTION:${plain(title)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}

export function download(name: string, text: string, type: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
