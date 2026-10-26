import type { ReactElement } from "react";
import styles from "./marketplace.module.css";

/**
 * Technical isometric line drawing of an empty 4-bay agent parts tray / chassis.
 * Matches the 30° isometric drafting style of the Machine drawing.
 * Uses only CSS custom properties from globals.css.
 */
export function EmptyTrayDrawing(): ReactElement {
  // Isometric projection constants: 30° isometric view, world units in mm
  const C = Math.cos(Math.PI / 6);
  const ox = 250;
  const oy = 148;

  function P(x: number, y: number, z: number): [number, number] {
    const px = Math.round((ox + (x - y) * C) * 10) / 10;
    const py = Math.round((oy + (x + y) * 0.5 - z) * 10) / 10;
    return [px, py];
  }

  function pt(x: number, y: number, z: number): string {
    const [px, py] = P(x, y, z);
    return `${px},${py}`;
  }

  function poly(pts: Array<[number, number, number]>): string {
    return "M " + pts.map(([x, y, z]) => pt(x, y, z)).join(" L ") + " Z";
  }

  function line(
    p1: [number, number, number],
    p2: [number, number, number],
  ): string {
    return `M ${pt(...p1)} L ${pt(...p2)}`;
  }

  // Tray dimensions
  const xMin = -128;
  const xMax = 128;
  const yMin = -64;
  const yMax = 64;
  const rimT = 6;
  const zBase = 0;
  const zRim = 24;
  const zFloor = 4;
  const zDiv = 18;

  // Outer faces
  const outerFront = poly([
    [xMin, yMax, zBase],
    [xMax, yMax, zBase],
    [xMax, yMax, zRim],
    [xMin, yMax, zRim],
  ]);

  const outerRight = poly([
    [xMax, yMin, zBase],
    [xMax, yMax, zBase],
    [xMax, yMax, zRim],
    [xMax, yMin, zRim],
  ]);

  // Top rim faces
  const rimFront = poly([
    [xMin, yMax - rimT, zRim],
    [xMax, yMax - rimT, zRim],
    [xMax, yMax, zRim],
    [xMin, yMax, zRim],
  ]);

  const rimRight = poly([
    [xMax - rimT, yMin, zRim],
    [xMax, yMin, zRim],
    [xMax, yMax, zRim],
    [xMax - rimT, yMax, zRim],
  ]);

  const rimBack = poly([
    [xMin, yMin, zRim],
    [xMax, yMin, zRim],
    [xMax, yMin + rimT, zRim],
    [xMin, yMin + rimT, zRim],
  ]);

  const rimLeft = poly([
    [xMin, yMin, zRim],
    [xMin + rimT, yMin, zRim],
    [xMin + rimT, yMax, zRim],
    [xMin, yMax, zRim],
  ]);

  // Interior cavity floor & rear visible walls
  const ixMin = xMin + rimT;
  const ixMax = xMax - rimT;
  const iyMin = yMin + rimT;
  const iyMax = yMax - rimT;

  const floor = poly([
    [ixMin, iyMin, zFloor],
    [ixMax, iyMin, zFloor],
    [ixMax, iyMax, zFloor],
    [ixMin, iyMax, zFloor],
  ]);

  const innerBackWall = poly([
    [ixMin, iyMin, zFloor],
    [ixMax, iyMin, zFloor],
    [ixMax, iyMin, zRim],
    [ixMin, iyMin, zRim],
  ]);

  const innerLeftWall = poly([
    [ixMin, iyMin, zFloor],
    [ixMin, iyMax, zFloor],
    [ixMin, iyMax, zRim],
    [ixMin, iyMin, zRim],
  ]);

  // 3 interior dividers separating 4 bays
  const divX = [-61, 0, 61];
  const divWidth = 3;

  // Bays midpoints
  const bayMidX = [-91, -30, 30, 91];

  // Leader line pin coordinates (pointing to empty slot 02)
  const [pinX, pinY] = P(-30, 0, zFloor);
  const elbowX = 350;
  const elbowY = 54;
  const textEndX = 460;

  // Second leader line (pointing to chassis flange)
  const [flangePinX, flangePinY] = P(xMin, 20, zBase);
  const flangeElbowX = 64;
  const flangeElbowY = 220;
  const flangeTextX = 16;

  return (
    <svg
      viewBox="0 0 510 270"
      className={styles.emptyTraySvg}
      role="img"
      aria-label="Schematic line drawing of an empty four-bay agent parts tray"
    >
      <title>Empty 4-Bay Agent Parts Tray</title>
      <desc>
        An isometric drafting illustration showing an empty parts tray waiting
        for agent modules to be slotted in.
      </desc>

      {/* Axis datum crosshair behind the tray */}
      <line
        x1={ox - 180}
        y1={oy}
        x2={ox + 180}
        y2={oy}
        className={styles.trayDatumAxis}
      />
      <line
        x1={ox}
        y1={oy - 100}
        x2={ox}
        y2={oy + 100}
        className={styles.trayDatumAxis}
      />

      {/* Ground drop-plane hairline */}
      <path
        d={poly([
          [xMin - 12, yMin - 12, zBase],
          [xMax + 12, yMin - 12, zBase],
          [xMax + 12, yMax + 12, zBase],
          [xMin - 12, yMax + 12, zBase],
        ])}
        className={styles.trayPlinth}
      />

      {/* Mounting flange tabs at corners */}
      <circle
        cx={P(xMin - 6, yMax + 6, zBase)[0]}
        cy={P(xMin - 6, yMax + 6, zBase)[1]}
        r="3"
        className={styles.trayMountHole}
      />
      <circle
        cx={P(xMax + 6, yMax + 6, zBase)[0]}
        cy={P(xMax + 6, yMax + 6, zBase)[1]}
        r="3"
        className={styles.trayMountHole}
      />
      <circle
        cx={P(xMax + 6, yMin - 6, zBase)[0]}
        cy={P(xMax + 6, yMin - 6, zBase)[1]}
        r="3"
        className={styles.trayMountHole}
      />

      {/* Outer structural walls with solid ground fill to occlude background */}
      <path d={outerFront} className={styles.trayOuterFace} />
      <path d={outerRight} className={styles.trayOuterFace} />

      {/* Front edge tick marks / scale */}
      {[-100, -75, -50, -25, 0, 25, 50, 75, 100].map((tx) => (
        <line
          key={`tick-${tx}`}
          x1={P(tx, yMax, zRim)[0]}
          y1={P(tx, yMax, zRim)[1]}
          x2={P(tx, yMax, zRim - 4)[0]}
          y2={P(tx, yMax, zRim - 4)[1]}
          className={styles.trayTick}
        />
      ))}

      {/* Interior walls */}
      <path d={innerBackWall} className={styles.trayInnerFace} />
      <path d={innerLeftWall} className={styles.trayInnerFace} />

      {/* Recessed cavity floor */}
      <path d={floor} className={styles.trayFloor} />

      {/* Top rim faces */}
      <path d={rimBack} className={styles.trayRim} />
      <path d={rimLeft} className={styles.trayRim} />
      <path d={rimFront} className={styles.trayRim} />
      <path d={rimRight} className={styles.trayRim} />

      {/* Dividers */}
      {divX.map((dx, i) => {
        const topFace = poly([
          [dx - divWidth / 2, iyMin, zDiv],
          [dx + divWidth / 2, iyMin, zDiv],
          [dx + divWidth / 2, iyMax, zDiv],
          [dx - divWidth / 2, iyMax, zDiv],
        ]);
        const frontFace = poly([
          [dx - divWidth / 2, iyMax, zFloor],
          [dx + divWidth / 2, iyMax, zFloor],
          [dx + divWidth / 2, iyMax, zDiv],
          [dx - divWidth / 2, iyMax, zDiv],
        ]);
        const rightFace = poly([
          [dx + divWidth / 2, iyMin, zFloor],
          [dx + divWidth / 2, iyMax, zFloor],
          [dx + divWidth / 2, iyMax, zDiv],
          [dx + divWidth / 2, iyMin, zDiv],
        ]);
        return (
          <g key={`div-${i}`}>
            <path d={topFace} className={styles.trayDividerTop} />
            <path d={frontFace} className={styles.trayDividerFront} />
            <path d={rightFace} className={styles.trayDividerRight} />
          </g>
        );
      })}

      {/* Bay internals: guide rails, dashed centerlines, backplane socket pins */}
      {bayMidX.map((mx, idx) => {
        const bayNum = String(idx + 1).padStart(2, "0");
        const [labelX, labelY] = P(mx, 32, zFloor);

        return (
          <g key={`bay-${idx}`}>
            {/* Guide rails on floor */}
            <path
              d={line([mx - 10, iyMin + 8, zFloor], [mx - 10, iyMax - 8, zFloor])}
              className={styles.trayRail}
            />
            <path
              d={line([mx + 10, iyMin + 8, zFloor], [mx + 10, iyMax - 8, zFloor])}
              className={styles.trayRail}
            />

            {/* Dashed alignment centerline */}
            <path
              d={line([mx, iyMin + 6, zFloor], [mx, iyMax - 6, zFloor])}
              className={styles.trayCenterline}
            />

            {/* Backplane edge socket connector */}
            <path
              d={poly([
                [mx - 14, iyMin, zFloor],
                [mx + 14, iyMin, zFloor],
                [mx + 14, iyMin + 5, zFloor + 8],
                [mx - 14, iyMin + 5, zFloor + 8],
              ])}
              className={styles.traySocket}
            />
            {/* Socket pins */}
            {[-8, -4, 0, 4, 8].map((px) => (
              <line
                key={`pin-${idx}-${px}`}
                x1={P(mx + px, iyMin + 5, zFloor + 2)[0]}
                y1={P(mx + px, iyMin + 5, zFloor + 2)[1]}
                x2={P(mx + px, iyMin + 5, zFloor + 6)[0]}
                y2={P(mx + px, iyMin + 5, zFloor + 6)[1]}
                className={styles.trayPin}
              />
            ))}

            {/* Mono bay label on floor */}
            <text
              x={labelX}
              y={labelY}
              className={styles.trayBayLabel}
              textAnchor="middle"
            >
              BAY {bayNum}
            </text>
          </g>
        );
      })}

      {/* Leader line 1: Pointing to empty slot 02 */}
      <circle cx={pinX} cy={pinY} r="3" className={styles.trayPinRing} />
      <circle cx={pinX} cy={pinY} r="1.2" className={styles.trayPinDot} />
      <path
        d={`M ${pinX} ${pinY} L ${elbowX} ${elbowY} H ${textEndX}`}
        className={styles.trayLeader}
      />
      <text x={elbowX + 6} y={elbowY - 8} className={styles.trayCalloutMono}>
        BAY 02 // CARTRIDGE BAY
      </text>
      <text x={elbowX + 6} y={elbowY + 12} className={styles.trayCalloutSub}>
        VACANT · AWAITING PRO ARTIFACT
      </text>

      {/* Leader line 2: Chassis note */}
      <circle
        cx={flangePinX}
        cy={flangePinY}
        r="2.5"
        className={styles.trayPinRing}
      />
      <circle
        cx={flangePinX}
        cy={flangePinY}
        r="1"
        className={styles.trayPinDot}
      />
      <path
        d={`M ${flangePinX} ${flangePinY} L ${flangeElbowX} ${flangeElbowY} H ${flangeTextX}`}
        className={styles.trayLeader}
      />
      <text
        x={flangeTextX}
        y={flangeElbowY - 6}
        className={styles.trayCalloutMono}
      >
        CHASSIS: MODULAR RACK
      </text>
      <text
        x={flangeTextX}
        y={flangeElbowY + 11}
        className={styles.trayCalloutSub}
      >
        4 BAYS · 0 OCCUPIED
      </text>
    </svg>
  );
}
