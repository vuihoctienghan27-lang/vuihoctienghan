// Bộ biểu tượng có sẵn của site (assets/js/ui-icons.js), dùng được trong React
const pathOf = (name) => window.UIIcons.svg(name).replace(/^<svg[^>]*>|<\/svg>$/g, '');

export function Icon({ name }) {
  return <svg className="ui-ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" dangerouslySetInnerHTML={{ __html: pathOf(name) }} />;
}

export function Tile({ name, tone = 'blue', size }) {
  return <span className={`ui-tile t-${tone}${size ? ` ${size}` : ''}`}><Icon name={name} /></span>;
}
