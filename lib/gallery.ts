// Venue photos in public/images. Add a photo: drop the file in public/images and add a line here.
// `alt` is also the description shown under the photo.
export type GalleryPhoto = { src: string; alt: string; width: number; height: number };

export const GALLERY: GalleryPhoto[] = [
  { src: "/images/crobar-4.jpeg", alt: "The bar at Crobar, with stools along the counter, a football match on the big screen and the glowing Crobar sign", width: 1280, height: 854 },
  { src: "/images/crobar-3.jpeg", alt: "A pool table with the balls racked and two cues laid out, screens and lounge chairs behind", width: 1280, height: 854 },
  { src: "/images/crobar-5.jpeg", alt: "The main room in warm light: tables and chairs, pool tables and screens along the walls", width: 1280, height: 854 },
  { src: "/images/crobar-6.jpeg", alt: "Rows of booths facing a wall of screens, with the pool tables beyond", width: 1280, height: 854 },
  { src: "/images/crobar-2.jpeg", alt: "The Crobar logo lit up on a panelled wall", width: 1280, height: 854 },
  { src: "/images/crobar-1.jpeg", alt: "Black-and-white view of the main room with the pool tables and screens", width: 1280, height: 854 },
];
