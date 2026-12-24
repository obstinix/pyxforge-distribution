// The tab icon: a letter in the site's face, on its ground. Not a logo.
export const GET = () =>
  new Response(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#0f0d0b"/><path d="M10 26V6h7.4c4 0 6.6 2.5 6.6 6.3s-2.6 6.3-6.6 6.3H14V26z" fill="#ec5f74"/><path d="M14 10v4.7h3c1.700 0 2.700-.9 2.700-2.350S18.700 10 17 10z" fill="#0f0d0b"/></svg>',
    { headers: { 'Content-Type': 'image/svg+xml' } },
  );
