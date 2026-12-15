// Logo Camusat. Pendant les fêtes (1er décembre – 6 janvier), un bonnet de Père Noël animé
// est posé sur la boule rouge du logo. Le reste de l'année, c'est l'image seule, inchangée.
//
// Le logo est souvent affiché en « object-contain » dans une boîte plus large que lui : la position
// réelle de l'image est donc recalculée (taille de la boîte, proportions du fichier) pour que le
// bonnet tombe toujours sur la boule, quelle que soit la taille d'affichage.
import { ImgHTMLAttributes, useEffect, useRef, useState } from "react";
import logo from "@/assets/images/logo-camusat.png";
import bonnet from "@/assets/images/bonnet-noel.png";
import { isChristmasSeason } from "@/components/ChristmasSnow";

// Boule rouge dans le fichier logo (1300 × 370), en fraction de l'image
const BALL_X = 0.141;     // centre horizontal
const BALL_TOP = 0.12;    // haut de la boule
const BALL_W = 0.215;     // largeur
const BALL_H = 0.76;      // hauteur
// Bonnet (bonnet-noel.png, 360 × 258) : centre de la bordure en fourrure, en fraction de l'image
const HAT_RATIO = 360 / 258;
const BRIM_X = 0.36;
const BRIM_Y = 0.67;

type Props = ImgHTMLAttributes<HTMLImageElement> & { wrapperClassName?: string };

export default function CamusatLogo({ wrapperClassName = "inline-block", alt = "Camusat", onLoad, ...img }: Props) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [hat, setHat] = useState<{ left: number; top: number; width: number } | null>(null);
  const festive = isChristmasSeason();

  useEffect(() => {
    const el = imgRef.current;
    if (!festive || !el) return;
    const place = () => {
      const bw = el.clientWidth, bh = el.clientHeight;
      const ratio = (el.naturalWidth || 1300) / (el.naturalHeight || 370);
      if (!bw || !bh) return setHat(null);
      // Taille réellement dessinée (object-contain centré ; sans object-contain, c'est la boîte elle-même)
      const contain = getComputedStyle(el).objectFit === "contain";
      const w = contain ? Math.min(bw, bh * ratio) : bw;
      const h = contain ? w / ratio : bh;
      const x0 = el.offsetLeft + (bw - w) / 2;
      const y0 = el.offsetTop + (bh - h) / 2;
      // La fourrure couvre toute la largeur de la boule et se pose juste sous son sommet
      const hatW = w * BALL_W * 1.45;
      const hatH = hatW / HAT_RATIO;
      setHat({
        left: x0 + w * BALL_X - hatW * BRIM_X,
        top: y0 + h * (BALL_TOP + BALL_H * 0.14) - hatH * BRIM_Y,
        width: hatW,
      });
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    el.addEventListener("load", place);
    return () => { ro.disconnect(); el.removeEventListener("load", place); };
  }, [festive]);

  if (!festive) return <img src={logo} alt={alt} onLoad={onLoad} {...img} />;

  return (
    <span className={`relative ${wrapperClassName}`}>
      <img ref={imgRef} src={logo} alt={alt} onLoad={onLoad} {...img} />
      {hat && (
        // Cycle : le bonnet tombe du haut, rebondit sur la boule, se balance, fait un petit saut,
        // puis s'envole vers le haut avant de retomber.
        <span
          className="erh-hat-drop absolute pointer-events-none"
          style={{ left: hat.left, top: hat.top, width: hat.width, height: hat.width / HAT_RATIO }}
        >
          <img src={bonnet} alt="" aria-hidden="true" draggable={false}
               className="erh-hat block w-full h-full select-none drop-shadow-sm" />
        </span>
      )}
    </span>
  );
}
