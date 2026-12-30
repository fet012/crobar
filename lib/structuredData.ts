import { GALLERY } from "./gallery";
import { venueConfig } from "./venue.config";

/**
 * schema.org description of Crobar for the links page (JSON-LD). Confirmed facts only:
 * add the street address, phone, opening hours and social links here once the owner supplies them.
 */
export function venueJsonLd(): string {
  const { url, name, tagline, logo, links } = venueConfig;
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", "@id": `${url}/#website`, url: `${url}/`, name, alternateName: `${name}, ${tagline}`, publisher: { "@id": `${url}/#bar` } },
      {
        "@type": "BarOrPub",
        "@id": `${url}/#bar`,
        url: `${url}/`,
        name,
        slogan: tagline,
        logo: url + logo.src,
        image: GALLERY.map((p) => url + p.src),
        hasMenu: links.menu,
        address: { "@type": "PostalAddress", addressLocality: "Lagos", addressCountry: "NG" },
      },
    ],
  };
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
