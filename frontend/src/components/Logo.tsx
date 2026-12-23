// El logo: el pajarito con alas de libro. Los colores salen de las variables --bird-… (global.css y dark.css).
export function Logo() {
  return (
    <svg className="logo" viewBox="3 4 93 69" aria-hidden="true">
      <path
        className="logo-body"
        fillRule="evenodd"
        d="M85.6 37.6 95.8 32.9 84.9 28.2C83.2 22 79.2 18 73.3 16.3L57.4 6.4 61.2 17.1C57.6 18.6 54.6 20.8 51.9 23.7L61.2 52.9A1.3 1.3 0 0 1 59.7 54.6C49.5 52 41.6 53.9 35.3 61A1.3 1.3 0 0 1 33.5 61.2L27 55.7C21.4 59.3 15.3 61.4 8.8 61.9 17 68.5 29 72.2 46.5 72.2 67 72.2 83.6 57.8 85.6 37.6ZM76.05 30.3a3.25 3.25 0 1 0-6.5 0 3.25 3.25 0 1 0 6.5 0Z"
      />
      <path
        className="logo-wing"
        d="M55.7 51.2 22 20.6C14.4 21.5 7.4 26 3.6 32.7L34.3 58.4C40.2 52.7 47 50.4 55.7 51.2Z"
      />
      <path className="logo-wing-back" d="M57.2 49.1 43.6 6.5C35.5 3 26 3.3 18.1 7.8L22.1 17.9Q22.9 17.9 23.4 18.4Z" />
    </svg>
  );
}
