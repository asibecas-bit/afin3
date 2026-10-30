export function invitationToken(value: string) {
  const input = value.trim();
  if (/^[a-f0-9]{64}$/.test(input)) return input;
  try {
    const url = new URL(input);
    if (
      url.protocol !== "https:" ||
      !["https://afin3.com", "https://www.afin3.com"].includes(url.origin) ||
      !!url.username ||
      !!url.password ||
      url.pathname !== "/invitacion"
    )
      return null;
    const token = url.searchParams.get("codigo");
    return token && /^[a-f0-9]{64}$/.test(token) ? token : null;
  } catch {
    return null;
  }
}
export function validGroup(name: string, description: string, category: string) {
  return (
    name.trim().length >= 3 &&
    name.trim().length <= 80 &&
    description.trim().length >= 10 &&
    description.trim().length <= 500 &&
    category.trim().length >= 2 &&
    category.trim().length <= 40
  );
}
