import logoImg from "@/assets/afin-logo-photo.webp";

export function Logo() {
  return (
    <img
      src={logoImg}
      alt="afín"
      width={1702}
      height={557}
      className="block h-auto w-[88px] shrink-0 sm:w-32"
    />
  );
}
