/** A file preview cannot load root-relative assets or the live guest API. */
(() => {
  if (location.protocol !== 'file:') return;
  const destination = new URL('http://127.0.0.1:8770/sea');
  const params = new URLSearchParams(location.search);
  const room = params.get('room');
  if (/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(room || '')) destination.searchParams.set('room', room);
  if (['rest', 'work', 'quiet'].includes(params.get('hello'))) destination.searchParams.set('hello', params.get('hello'));
  location.replace(destination.href);
})();
