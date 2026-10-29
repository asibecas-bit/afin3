import logoImg from "@/assets/afin3-logo-photo.webp";

export function Logo() {
  return (
    <img
      src={logoImg}
      alt="afin3"
      width={2170}
      height={725}
      className="block h-auto w-[88px] shrink-0 sm:w-32"
    />
  );
}
