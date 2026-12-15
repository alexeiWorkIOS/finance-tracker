/**
 * MyCash: car brands.
 * Vector marks of real car brands, drawn as simple SVG (24×24, currentColor).
 */

export const CAR_BRANDS = [
  {
    id: "lada", name: "Lada", color: "#0f6cbd",
    svg: "<path d='M11.4 2.6v11H5.2z' fill='currentColor'/><path d='M12.8 6v7.6h5.6z' fill='currentColor'/>" +
      "<path d='M4.4 14.4h15.2l-2 4a2.2 2.2 0 0 1-2 1.3H8.4a2.2 2.2 0 0 1-2-1.3z' fill='currentColor'/>"
  },
  {
    id: "toyota", name: "Toyota", color: "#eb0a1e",
    svg: "<g fill='none' stroke='currentColor' stroke-width='1.7'><ellipse cx='12' cy='12' rx='10.4' ry='6.9'/>" +
      "<ellipse cx='12' cy='12' rx='3.4' ry='6.9'/><ellipse cx='12' cy='6.3' rx='6.2' ry='2.5'/></g>"
  },
  {
    id: "bmw", name: "BMW", color: "#1c69d4",
    svg: "<g fill='currentColor'><path d='M12 12V2.2a9.8 9.8 0 0 1 6.9 2.9z'/>" +
      "<path d='M12 12h9.8a9.8 9.8 0 0 1-2.9 6.9z'/><path d='M12 12v9.8a9.8 9.8 0 0 1-6.9-2.9z'/>" +
      "<path d='M12 12H2.2a9.8 9.8 0 0 1 2.9-6.9z'/></g>" +
      "<circle cx='12' cy='12' r='10' fill='none' stroke='currentColor' stroke-width='1.7'/>"
  },
  {
    id: "mercedes", name: "Mercedes", color: "#6b7280",
    svg: "<circle cx='12' cy='12' r='10' fill='none' stroke='currentColor' stroke-width='1.6'/>" +
      "<path d='M12 12V2.6M12 12 4 17.1M12 12l8 5.1' fill='none' stroke='currentColor' stroke-width='1.7' stroke-linecap='round'/>"
  },
  {
    id: "audi", name: "Audi", color: "#bb0a30",
    svg: "<g fill='none' stroke='currentColor' stroke-width='1.6'>" +
      "<circle cx='4.9' cy='12' r='4.1'/><circle cx='9.7' cy='12' r='4.1'/>" +
      "<circle cx='14.5' cy='12' r='4.1'/><circle cx='19.3' cy='12' r='4.1'/></g>"
  },
  {
    id: "vw", name: "Volkswagen", color: "#001e50",
    svg: "<circle cx='12' cy='12' r='10.2' fill='none' stroke='currentColor' stroke-width='1.5'/>" +
      "<path d='M4.6 6.2 8.9 17.4 12 9.4 15.1 17.4 19.4 6.2' fill='none' stroke='currentColor' stroke-width='1.7' stroke-linejoin='round'/>" +
      "<path d='M8.4 6.2 12 15.4 15.6 6.2' fill='none' stroke='currentColor' stroke-width='1.3' stroke-linejoin='round'/>"
  },
  {
    id: "hyundai", name: "Hyundai", color: "#002c5f",
    svg: "<ellipse cx='12' cy='12' rx='11' ry='6.6' transform='rotate(-14 12 12)' fill='none' stroke='currentColor' stroke-width='1.5'/>" +
      "<path d='M9.5 7.6 8.2 16.4M14.5 7.6l-1.3 8.8M8.6 12.6l7-1.3' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round'/>"
  },
  {
    id: "kia", name: "Kia", color: "#05141f",
    svg: "<ellipse cx='12' cy='12' rx='10.6' ry='6' transform='rotate(-12 12 12)' fill='none' stroke='currentColor' stroke-width='1.8'/>" +
      "<path d='M10.4 8.6 9.2 15.4M13.6 8.6v6.8M9.4 12.2l3.4-.4' fill='none' stroke='currentColor' stroke-width='1.5' stroke-linecap='round'/>"
  },
  {
    id: "nissan", name: "Nissan", color: "#c3002f",
    svg: "<circle cx='12' cy='12' r='10' fill='none' stroke='currentColor' stroke-width='1.5'/>" +
      "<rect x='3.6' y='10.2' width='16.8' height='3.6' rx='1' fill='currentColor'/>"
  },
  {
    id: "renault", name: "Renault", color: "#efdf00",
    svg: "<path d='M12 2.4 19.6 12 12 21.6 4.4 12z' fill='none' stroke='currentColor' stroke-width='1.7' stroke-linejoin='round'/>" +
      "<path d='M12 7.2 15.8 12 12 16.8 8.2 12z' fill='currentColor'/>"
  },
  {
    id: "mitsubishi", name: "Mitsubishi", color: "#e60012",
    svg: "<g fill='currentColor'><path d='M12 1.6 15 9 12 11.6 9 9z'/>" +
      "<path d='M12 1.6 15 9 12 11.6 9 9z' transform='rotate(120 12 12.4)'/>" +
      "<path d='M12 1.6 15 9 12 11.6 9 9z' transform='rotate(240 12 12.4)'/></g>"
  },
  {
    id: "chevrolet", name: "Chevrolet", color: "#d4a017",
    svg: "<path d='M1.6 9.2h4.8L8.8 4.4h6.4l2.4 4.8h4.8v5.6h-4.8L15.2 19.6H8.8l-2.4-4.8H1.6z' fill='currentColor'/>"
  },
  {
    id: "honda", name: "Honda", color: "#e11b22",
    svg: "<rect x='2.4' y='3.4' width='19.2' height='17.2' rx='5' fill='none' stroke='currentColor' stroke-width='1.6'/>" +
      "<path d='M8.4 4.6v14.8M15.6 4.6v14.8M8.4 12h7.2' fill='none' stroke='currentColor' stroke-width='2.1'/>"
  },
  {
    id: "mazda", name: "Mazda", color: "#101820",
    svg: "<ellipse cx='12' cy='12' rx='10.8' ry='6.8' fill='none' stroke='currentColor' stroke-width='1.6'/>" +
      "<path d='M12 7.8 4.6 14.2h1.9L12 9.8l5.5 4.4h1.9z' fill='currentColor'/>"
  },
  {
    id: "subaru", name: "Subaru", color: "#003399",
    svg: "<ellipse cx='12' cy='12' rx='10.8' ry='6.8' fill='none' stroke='currentColor' stroke-width='1.6'/>" +
      "<g fill='currentColor'><circle cx='12' cy='7.8' r='1.3'/><circle cx='8.9' cy='10.5' r='1.1'/>" +
      "<circle cx='15.1' cy='10.5' r='1.1'/><circle cx='10.7' cy='14.4' r='1.1'/><circle cx='13.3' cy='14.4' r='1.1'/></g>"
  },
  {
    id: "volvo", name: "Volvo", color: "#1c3f94",
    svg: "<circle cx='10.6' cy='13.4' r='7.6' fill='none' stroke='currentColor' stroke-width='1.8'/>" +
      "<path d='M14.8 9.2 21 3M15.4 3H21v5.6' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round'/>"
  },
  {
    id: "tesla", name: "Tesla", color: "#cc0000",
    svg: "<path d='M2.6 5.4C5.7 4.2 8.8 3.6 12 3.6s6.3.6 9.4 1.8l-1.7 2.5c-1.6-.6-3.2-1-4.7-1.2L12 21 9 6.7c-1.5.2-3.1.6-4.7 1.2z' fill='currentColor'/>"
  },
  {
    id: "ford", name: "Ford", color: "#00274e",
    svg: "<ellipse cx='12' cy='12' rx='10.8' ry='6.4' fill='none' stroke='currentColor' stroke-width='1.6'/>" +
      "<text x='12' y='15.4' text-anchor='middle' font-size='7.4' font-style='italic' font-weight='700' font-family='Georgia,serif' fill='currentColor'>Ford</text>"
  },
  {
    id: "other", name: "Другое", color: "#64748b",
    svg: "<path d='M2.6 15.6h18.8M5.2 15.6l1.7-5.2A2.4 2.4 0 0 1 9.2 8.8h5.6a2.4 2.4 0 0 1 2.3 1.6l1.7 5.2' fill='none' stroke='currentColor' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round'/>" +
      "<circle cx='7.4' cy='16.6' r='1.7' fill='currentColor'/><circle cx='16.6' cy='16.6' r='1.7' fill='currentColor'/>"
  }
];

export function carBrandById(id) {
  return CAR_BRANDS.find(b => b.id === id) || null;
}

/** SVG или старый эмодзи из сохранённых данных. */
export function carIconHtml(icon, size) {
  const brand = carBrandById(icon);
  const s = size || 24;
  if (!brand) return null;
  return "<svg viewBox='0 0 24 24' width='" + s + "' height='" + s + "' aria-hidden='true'>" + brand.svg + "</svg>";
}
