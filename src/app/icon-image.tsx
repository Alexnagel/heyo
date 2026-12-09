import { ImageResponse } from "next/og";

/** Shared app icon: three sound bars on an orange gradient. */
export function iconImage(size: number, rounded: boolean) {
  const bar = (h: number) => (
    <div style={{ width: size * 0.12, height: size * h, background: "white", borderRadius: size * 0.06 }} />
  );
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: size * 0.07,
          background: "linear-gradient(145deg, #ff8a3d, #e8452a)",
          borderRadius: rounded ? size * 0.22 : 0,
        }}
      >
        {bar(0.3)}
        {bar(0.52)}
        {bar(0.38)}
      </div>
    ),
    { width: size, height: size },
  );
}
