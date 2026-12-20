/**
 * UEG 右侧边栏 3D《流浪地球》WebGL 着色器与 32K 纯粒子几何生成器。
 *
 * 独立于 DOM/状态，方便后续单独调优写实地表、推进发动机群分布与 32K GPU 点云。
 */
const UEG_OPS_VERT_SRC = `
  attribute vec2 a_pos;
  void main() {
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`

// 实时 3D《流浪地球》“再见太阳系”侧视推进 GLSL 着色器（写实深蓝地表与大陆 + 左侧日照冰雾晨昏线 + 右侧弧形行星发动机群火炬带 + 向右拖曳的域扭曲丝绸蓝紫电离尾焰 + 远景孤星）
const UEG_OPS_FRAG_SRC = `
  precision highp float;
  uniform vec2 u_res;
  uniform float u_time;
  uniform float u_power;
  uniform float u_yaw;
  uniform float u_pitch;
  uniform float u_mode;
  uniform float u_light;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);
    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);
    return mix(nxy0, nxy1, f.z);
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * noise3(p);
      p = p * 2.03 + vec3(13.7, 7.1, 19.3);
      a *= 0.5;
    }
    return v;
  }

  // 规律精密的赤道转向发动机环带（位于赤道经线偏推进侧，严格等距不乱抖）
  vec3 evalSteeringRing(vec3 p, vec3 ringN, vec3 ringU, vec3 ringV, float count, float beltOffset, float phaseShift, float scale, float t, float power) {
    float dBelt = dot(p, ringN) - beltOffset;
    if (abs(dBelt) > 0.075) return vec3(0.0);
    float ang = atan(dot(p, ringV), dot(p, ringU));
    float scaled = (ang / 6.2831853 + 0.5) * count + phaseShift;
    float idx = floor(scaled);
    float f = fract(scaled) - 0.5;

    vec3 acc = vec3(0.0);
    for (int k = -1; k <= 1; k++) {
      float cid = mod(idx + float(k) + count, count);
      float dA = (f - float(k)) * (6.2831853 / count);
      float dB = dBelt;
      float d2 = dA * dA + dB * dB;
      float pulse = 0.88 + 0.12 * sin(t * 2.6 + cid * 1.15 + phaseShift * 3.1);
      float amp = scale * pulse * (0.78 + 0.48 * power);

      float core = exp(-d2 * 5200.0);
      float halo = exp(-d2 * 560.0);
      float glint = (exp(-abs(dA) * 90.0) * exp(-abs(dB) * 280.0) + exp(-abs(dB) * 90.0) * exp(-abs(dA) * 280.0)) * 0.40;
      float jetRight = smoothstep(-0.004, 0.010, dB) * exp(-max(0.0, dB) * 32.0) * exp(-dA * dA * 3400.0);

      acc += vec3(1.0, 0.99, 1.0) * (core * 1.55 + glint * 0.68) * amp;
      acc += vec3(0.22, 0.58, 1.0) * (halo * 0.78 + jetRight * 0.72) * amp;
    }
    return acc;
  }

  // 推进面（右后半球）万座行星推进发动机群：
  // 严格遵守物理推进矢量 —— 前迎风半球（dot(p, ringN) <= 0.04）绝对零发动机！
  // 仅在转向环后方的推进半球大陆上，按自然地形走廊分布细密璀璨的星簇级蓝白发动机阵列（彻底杜绝大波点网格）。
  vec3 evalRearPropulsionEngines(vec3 p, vec3 ringN, float landMask, float t, float power) {
    float rearDepth = dot(p, ringN);
    // 硬隔离：前半球（地球朝左前进迎风面）绝对禁止出现任何发动机
    if (rearDepth < 0.055 || landMask < 0.42) return vec3(0.0);

    // 越接近推进半球与陆地核心，引擎群越密集炽亮；转向环后方自然平滑展开
    float rearEnv = smoothstep(0.055, 0.24, rearDepth);
    float continentCorridor = smoothstep(0.42, 0.60, landMask);
    // 低频地理集群权重（如欧亚高原/沿海推进带），制造自然疏密簇群而非均匀波点
    float clusterField = smoothstep(0.30, 0.66, fbm3(p * 4.8 + vec3(1.7, -2.3, 0.9)));

    // 双尺度极细星簇引擎点（针尖级锐利，一眼是“成千上万座推进发动机”而非几十个大圆点）
    vec3 g1 = p * 46.0 + vec3(3.7, 1.9, -2.4);
    vec3 c1 = floor(g1);
    vec3 f1 = fract(g1) - 0.5;
    float r1 = hash31(c1);
    vec3 j1 = vec3(hash31(c1 + 11.3), hash31(c1 + 27.9), hash31(c1 + 43.1)) - 0.5;
    float d1 = length(f1 - j1 * 0.42);
    float on1 = step(0.60, r1) * exp(-d1 * d1 * 48.0);
    float halo1 = step(0.60, r1) * exp(-d1 * d1 * 11.0);

    vec3 g2 = p * 84.0 + vec3(-4.1, 6.3, 2.8);
    vec3 c2 = floor(g2);
    vec3 f2 = fract(g2) - 0.5;
    float r2 = hash31(c2);
    vec3 j2 = vec3(hash31(c2 + 19.1), hash31(c2 + 31.7), hash31(c2 + 53.3)) - 0.5;
    float d2 = length(f2 - j2 * 0.38);
    float on2 = step(0.52, r2) * exp(-d2 * d2 * 54.0);

    float pulse = 0.84 + 0.16 * sin(t * 2.8 + r1 * 38.0);
    float mask = rearEnv * continentCorridor * (0.35 + 0.85 * clusterField) * (0.72 + 0.58 * power) * pulse;

    // 向推进右缘拉出的细微电离尾焰流丝
    float limbTrail = smoothstep(0.22, 0.85, rearDepth) * pow(1.0 - abs(fbm3(vec3(p.x * 6.5 - t * 0.9, p.y * 22.0, p.z * 9.0)) * 2.0 - 1.0), 3.0);

    vec3 col = vec3(0.96, 0.99, 1.0) * (on1 * 1.45 + on2 * 0.95) * mask
             + vec3(0.20, 0.58, 1.0) * (halo1 * 0.62 * mask + limbTrail * rearEnv * continentCorridor * 0.48 * (0.65 + 0.45 * power));
    return col;
  }

  void main() {
    float aspect = u_res.x / max(u_res.y, 1.0);
    vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;

    // 电影级“再见太阳系”自适应构图：地球居中微偏左，左侧留出微弱太阳余晖与冰雾晨昏线，右侧留出长距蓝紫丝绸尾焰与远星
    float R = min(0.355, aspect * 0.215);
    vec2 center = vec2(-min(aspect, 1.92) * 0.11, 0.0);
    vec2 sp = (uv - center) / R;
    float r2 = dot(sp, sp);
    float r = sqrt(r2);

    // 支持鼠标拖拽微调 3D 观察角，默认 (0,0) 即原片正侧视构图
    float cy = cos(u_yaw), sy = sin(u_yaw);
    float cp = cos(u_pitch), spx = sin(u_pitch);
    mat3 rotY = mat3(cy, 0.0, sy, 0.0, 1.0, 0.0, -sy, 0.0, cy);
    mat3 rotX = mat3(1.0, 0.0, 0.0, 0.0, cp, -spx, 0.0, spx, cp);
    mat3 toLocal = rotX * rotY;

    vec3 deepIndigo = vec3(0.045, 0.11, 0.44);
    vec3 royalBlue  = vec3(0.18, 0.42, 1.0);
    vec3 iceSilk    = vec3(0.86, 0.92, 1.0);
    vec3 col = vec3(0.0);

    // ── A. 深空微尘星点 ──
    vec2 starCell = floor((uv + 2.0) * 76.0);
    vec2 starUv = fract((uv + 2.0) * 76.0) - 0.5;
    float sh = hash21(starCell);
    if (sh > 0.976) {
      float sd = length(starUv);
      float twinkle = 0.72 + 0.28 * sin(u_time * 1.5 + sh * 90.0);
      col += vec3(0.76, 0.84, 1.0) * smoothstep(0.14, 0.01, sd) * (sh - 0.976) * 16.0 * twinkle;
    }

    // ── B. 左侧远景渐远太阳微光（极克制暖白-淡紫日晕，绝不污染深黑界面边缘） ──
    float leftSpace = (center.x - R) - (-aspect * 0.5);
    if (leftSpace > 0.16) {
      vec2 sunPos = vec2(-aspect * 0.41, 0.02);
      vec2 sd = uv - sunPos;
      float dSun = length(sd);
      float sAng = atan(sd.y, sd.x);
      float sRays = 0.78 + 0.22 * sin(sAng * 6.0 + 0.5) * sin(sAng * 11.0 - 0.4);
      float sunHalo = exp(-dSun * 7.8) * 0.34 * sRays + exp(-dSun * 17.5) * 0.52;
      float sunCore = exp(-dSun * 46.0) * 0.85;
      float sunScale = smoothstep(0.16, 0.34, leftSpace);
      col += (vec3(0.32, 0.30, 0.52) * sunHalo + vec3(1.0, 0.90, 0.86) * sunCore) * sunScale;
    }

    // ── C. 向右拖曳的电影级丝绸状蓝紫电离尾焰（包裹地球上下极缘，域扭曲脊状丝绸气流向右优雅收束） ──
    float wakeStart = smoothstep(-0.18, 0.58, sp.x);
    float tailX = max(0.0, sp.x - 0.72);
    float edgeWave = (fbm3(vec3(sp.x * 1.05 - u_time * 0.30, sp.y * 1.75, 1.9)) - 0.5) * 0.42;
    float halfH = mix(1.06, 0.46, clamp(tailX / 1.95, 0.0, 1.0)) + edgeWave * smoothstep(0.20, 1.15, sp.x);
    float wrapY = sp.y / max(0.30, halfH);
    float outMask = smoothstep(0.95, 1.04, r) * wakeStart;

    // 多尺度域扭曲脊状丝绸纹理（制造“丝缕分明”的剥离大气与等离子流，彻底告别模糊色块与方格点阵）
    vec2 sCoord = vec2(sp.x * 1.12 - u_time * (0.34 + 0.26 * u_power), wrapY * 3.15);
    float dw1 = fbm3(vec3(sCoord * 0.72, u_time * 0.11));
    float dw2 = fbm3(vec3(sCoord * 0.72 + vec2(4.7, 2.3), u_time * 0.11 + 3.1));
    vec2 wCoord = sCoord + vec2(dw1 - 0.5, dw2 - 0.5) * 2.15;

    float f1 = fbm3(vec3(wCoord * vec2(0.82, 1.55), u_time * 0.14));
    float f2 = fbm3(vec3(wCoord * vec2(1.42, 3.20) - vec2(u_time * 0.24, 0.0), 5.3));
    float f3 = fbm3(vec3(wCoord * vec2(2.15, 5.60) - vec2(u_time * 0.42, 0.0), 9.1));

    float strand1 = pow(1.0 - abs(f1 * 2.0 - 1.0), 2.3);
    float strand2 = pow(1.0 - abs(f2 * 2.0 - 1.0), 3.2);
    float strand3 = pow(1.0 - abs(f3 * 2.0 - 1.0), 4.2);

    float yAbs = abs(wrapY);
    float yEnv = smoothstep(1.14, 0.22, yAbs);
    // 上下包络丝带 + 中央指向远景孤星的主核心气流束
    float rimRibbons = exp(-pow(yAbs - 0.72, 2.0) * 14.0) * 0.58;
    float coreRibbon = exp(-yAbs * yAbs * 4.5) * 0.78;
    float shape = (0.34 + rimRibbons + coreRibbon) * yEnv;

    float xFade = exp(-tailX * (0.92 - 0.16 * u_power));
    float limbAura = exp(-max(0.0, r - 1.0) * 4.8) * smoothstep(0.08, 0.88, sp.x);

    float veilBody = (0.28 + 0.72 * strand1) * shape * xFade * outMask;
    float silkLines = (strand2 * 0.65 + strand3 * 0.85) * shape * xFade * outMask;

    col += mix(deepIndigo, royalBlue, 0.58) * (veilBody * (1.05 + 0.34 * u_power) + limbAura * 0.72);
    col += mix(royalBlue, iceSilk, 0.68) * silkLines * (0.95 + 0.42 * u_power);

    // 地球右缘向外疾射的极细密集推进发动机微束（与球面右侧弧带无缝衔接）
    float rightRimJets = smoothstep(0.45, 0.96, sp.x) * smoothstep(0.95, 1.02, r) * exp(-max(0.0, r - 1.0) * 11.5);
    float jetHairs = pow(1.0 - abs(fbm3(vec3(sp.x * 4.5 - u_time * 1.1, sp.y * 28.0, 2.4)) * 2.0 - 1.0), 2.8);
    col += mix(royalBlue, iceSilk, 0.52) * rightRimJets * (0.35 + 1.15 * jetHairs) * (0.85 + 0.35 * u_power);

    // ── D. 地球左前缘激波冰雾与细碎雪粒飞溅（复刻原片左侧日照冰盖边缘的白雾微粒） ──
    float bowMask = smoothstep(-0.56, -0.92, sp.x) * exp(-sp.y * sp.y * 5.0)
                  * smoothstep(0.95, 1.01, r) * exp(-max(0.0, r - 0.99) * 10.5);
    float bowMist = fbm3(vec3(sp * 7.5 + vec2(u_time * 0.22, 0.0), 2.1));
    float bowSpark = pow(noise3(vec3(sp * 44.0 + vec2(u_time * 0.38, 0.0), 1.4)), 4.6);
    col += vec3(0.86, 0.88, 1.0) * bowMask * (bowMist * 0.75 + bowSpark * 2.2);

    // ── E. 写实 3D 流浪地球主体（深邃宝蓝海洋 + 低调褐灰写实大陆 + 左鼻白雪云盖 + 中央闪烁冰云带 + 右侧炽亮弧形行星发动机火炬阵） ──
    if (r2 < 1.0) {
      float z = sqrt(1.0 - r2);
      vec3 N = vec3(sp.x, sp.y, z);
      vec3 p = toLocal * N;

      // 1. 写实大陆与深海分布（上下两极/高纬偏陆、中纬深海通道，高度还原原片南北棕灰大陆与深蓝大洋构图）
      float cWarp = fbm3(p * 3.1 + vec3(1.8, -0.7, 1.2));
      float elev = fbm3(p * 2.25 + vec3(cWarp * 0.85, -cWarp * 0.55, 0.35));
      // 轻微引导北亚与南澳大洲落位，同时保留自然海岸线碎裂细节
      float northBias = smoothstep(0.32, 0.78, p.y) * smoothstep(-0.35, 0.35, p.x + 0.15) * 0.14;
      float southBias = smoothstep(-0.36, -0.76, p.y) * smoothstep(0.45, -0.25, abs(p.x - 0.04)) * 0.16;
      float landMask = smoothstep(0.50, 0.555, elev + northBias + southBias);
      float relief = fbm3(p * 8.4 + vec3(4.1, 2.3, -1.7));

      vec3 oceanCol = mix(vec3(0.020, 0.052, 0.24), vec3(0.065, 0.150, 0.45), fbm3(p * 3.6));
      vec3 landCol  = mix(vec3(0.14, 0.11, 0.13), vec3(0.31, 0.24, 0.22), relief);
      // 寒冷冰冻期地表自带大气瑞利散射深蓝罩层，还原原片深邃冷峻质感而非亮黄土块
      landCol = mix(landCol, vec3(0.16, 0.24, 0.46), 0.26 + smoothstep(0.55, 0.88, abs(p.y)) * 0.34);
      vec3 surface = mix(oceanCol, landCol, landMask);

      // 2. 左侧渐远太阳光照 + 球体深邃暗部 + 右侧万台引擎宝蓝反光
      vec3 sunDir = normalize(vec3(-0.88, 0.04, 0.47));
      float sunDiff = smoothstep(-0.42, 0.86, dot(N, sunDir));
      float engineGlowSide = smoothstep(-0.08, 0.78, N.x);
      vec3 litEarth = surface * (0.24 + 0.86 * sunDiff)
                    + surface * vec3(0.18, 0.42, 1.0) * engineGlowSide * 0.68;

      // 海洋微弱日照镜面反光
      vec3 halfV = normalize(sunDir + vec3(0.0, 0.0, 1.0));
      float spec = pow(max(0.0, dot(N, halfV)), 22.0) * (1.0 - landMask) * sunDiff * 0.24;
      litEarth += vec3(0.68, 0.76, 1.0) * spec;

      // 暗面大陆微弱暖琥珀地下城灯光星簇（原片右侧暗部隐约可见的暖色星点）
      float cityNoise = pow(noise3(p * 34.0 + vec3(2.4, 5.1, 1.3)), 5.8);
      float cityMask = landMask * smoothstep(0.02, 0.52, p.x) * smoothstep(0.52, -0.05, abs(p.y));
      litEarth += vec3(1.0, 0.66, 0.32) * cityNoise * cityMask * 2.1;

      // 3. 左侧迎风冰封白云盖 + 横贯中纬的闪烁白霜冰云旋涡带（精准还原原片正面大片银白冰雾细节）
      vec3 clP = p * 3.8 + vec3(u_time * 0.022, 0.0, 0.0);
      float clWarp = fbm3(clP * 1.45);
      float clouds = fbm3(clP + vec3(clWarp * 0.9, -clWarp * 0.6, 0.4));
      // 左侧鼻端厚重日照白云冰盖（原片最左侧明显的大团雪白冰云盖）
      float bowCap = smoothstep(-0.46, -0.78, p.x) * exp(-p.y * p.y * 5.6) * smoothstep(0.22, 0.58, clouds);
      // 中央横贯银白细碎冰雾云带
      float eqSwirl = exp(-p.y * p.y * 6.4) * smoothstep(0.36, -0.58, p.x);
      float cloudWisps = smoothstep(0.46, 0.78, clouds) * (0.24 + 0.76 * eqSwirl);
      float frostGlitter = pow(noise3(p * 48.0 + vec3(u_time * 0.05, 0.0, 0.0)), 4.4) * eqSwirl * smoothstep(0.30, 0.64, clouds);

      vec3 cloudCol = mix(vec3(0.48, 0.58, 0.86), vec3(0.96, 0.96, 1.0), 0.40 + 0.60 * sunDiff);
      litEarth = mix(litEarth, cloudCol, clamp(bowCap * 0.96 + cloudWisps * 0.62, 0.0, 0.96));
      litEarth += vec3(0.94, 0.95, 1.0) * frostGlitter * (1.42 + 0.55 * sunDiff);

      // 4. 规律精密的赤道转向发动机双环（位于分界经线）+ 仅分布于右后推进半球陆地的万座推进发动机群（前半球严格零引擎）
      vec3 ringN = normalize(vec3(0.935, 0.0, -0.355));
      vec3 ringU = normalize(vec3(0.355, 0.0, 0.935));
      vec3 ringV = vec3(0.0, 1.0, 0.0);
      vec3 steering = evalSteeringRing(p, ringN, ringU, ringV, 52.0, 0.0, 0.0, 1.0, u_time, u_power)
                    + evalSteeringRing(p, ringN, ringU, ringV, 52.0, 0.036, 0.5, 0.44, u_time, u_power);
      vec3 rearThrusters = evalRearPropulsionEngines(p, ringN, landMask, u_time, u_power);
      float beltBaseGlow = exp(-pow(dot(p, ringN) - 0.012, 2.0) * 190.0) * (0.05 + 0.04 * u_power);
      litEarth += steering + rearThrusters + vec3(0.16, 0.46, 1.0) * beltBaseGlow;

      // 5. 右缘千座推进发动机细密光束与贴面电离剥离气流（球面右边缘至外拖尾的无缝过渡）
      float limbEngBand = smoothstep(0.56, 0.92, p.x);
      float limbStreaks = pow(1.0 - abs(fbm3(vec3(p.x * 5.2 - u_time * 0.85, p.y * 28.0, p.z * 6.0)) * 2.0 - 1.0), 2.8);
      litEarth += mix(royalBlue, iceSilk, 0.55) * limbEngBand * (0.22 + 0.95 * limbStreaks) * (0.72 + 0.35 * u_power);

      // 6. 电影级双侧菲涅尔大气边缘光：左侧锐利银白紫日照月牙边 + 右侧炽亮电光蓝推进大气层
      float fresnel = 1.0 - z;
      float leftRim = pow(fresnel, 3.2) * smoothstep(-0.18, 0.72, -N.x);
      float rightRim = pow(fresnel, 2.15) * smoothstep(0.02, 0.84, N.x);
      float polarRim = pow(fresnel, 2.8) * smoothstep(0.45, 0.98, abs(N.y)) * smoothstep(-0.35, 0.45, N.x);
      litEarth += vec3(0.92, 0.93, 1.0) * leftRim * 1.42;
      litEarth += mix(royalBlue, iceSilk, 0.44) * (rightRim * (1.28 + 0.34 * u_power) + polarRim * 0.85);

      float edgeAA = smoothstep(1.0, 0.972, r);
      col = mix(col, litEarth, edgeAA);
    }

    // ── G. 电影级柔和色调映射 + 宽椭圆软渐隐（深色深空发光 / 浅色航天蓝图透明融合，彻底零纯黑框） ──
    float fadeMode = 1.0 - clamp(u_mode, 0.0, 1.0);
    vec2 edgeUv = gl_FragCoord.xy / u_res;
    float radDist = length((edgeUv - vec2(0.50, 0.50)) * vec2(1.94, 1.98));
    float vig = 1.0 - smoothstep(0.72, 1.0, radDist);

    if (u_light > 0.5) {
      // 浅灰日间模式：直接透明融入浅色侧栏，蓝图钴蓝丝绸尾焰 + 立体写实地球 + 极细冰蓝左缘轮廓（零黑框）
      float wakeRaw = veilBody * (0.98 + 0.30 * u_power)
                    + silkLines * (1.08 + 0.38 * u_power)
                    + limbAura * 0.54
                    + rightRimJets * (0.34 + 1.12 * jetHairs) * 0.88;
      float bowRaw = bowMask * (bowMist * 0.50 + bowSpark * 1.15);
      float orbShadow = exp(-max(0.0, r - 0.985) * 15.0) * smoothstep(0.95, 1.02, r) * 0.32;

      vec3 wakeCol = mix(vec3(0.20, 0.48, 0.86), vec3(0.05, 0.24, 0.62), clamp(silkLines * 0.85 + limbAura * 0.55, 0.0, 1.0));
      wakeCol = mix(wakeCol, vec3(0.28, 0.62, 0.96), clamp(rightRimJets * jetHairs * 0.85, 0.0, 0.65));
      float wakeA = clamp(wakeRaw * 0.72 + bowRaw * 0.48 + orbShadow, 0.0, 0.92);
      vec3 outBgCol = mix(wakeCol, vec3(0.10, 0.28, 0.56), clamp(orbShadow * 2.2, 0.0, 0.72));

      float planetA = 0.0;
      vec3 planetCol = vec3(0.0);
      if (r2 < 1.0) {
        float z = sqrt(1.0 - r2);
        vec3 N = vec3(sp.x, sp.y, z);
        vec3 p = toLocal * N;

        float cWarp = fbm3(p * 3.1 + vec3(1.8, -0.7, 1.2));
        float elev = fbm3(p * 2.25 + vec3(cWarp * 0.85, -cWarp * 0.55, 0.35));
        float northBias = smoothstep(0.32, 0.78, p.y) * smoothstep(-0.35, 0.35, p.x + 0.15) * 0.14;
        float southBias = smoothstep(-0.36, -0.76, p.y) * smoothstep(0.45, -0.25, abs(p.x - 0.04)) * 0.16;
        float landMask = smoothstep(0.50, 0.555, elev + northBias + southBias);
        float relief = fbm3(p * 8.4 + vec3(4.1, 2.3, -1.7));

        vec3 oceanCol = mix(vec3(0.045, 0.14, 0.42), vec3(0.11, 0.29, 0.68), fbm3(p * 3.6));
        vec3 landCol  = mix(vec3(0.20, 0.22, 0.29), vec3(0.38, 0.34, 0.35), relief);
        landCol = mix(landCol, vec3(0.22, 0.34, 0.58), 0.28 + smoothstep(0.55, 0.88, abs(p.y)) * 0.30);
        vec3 surface = mix(oceanCol, landCol, landMask);

        vec3 sunDir = normalize(vec3(-0.88, 0.04, 0.47));
        float sunDiff = smoothstep(-0.42, 0.86, dot(N, sunDir));
        float engineGlowSide = smoothstep(-0.08, 0.78, N.x);
        vec3 litDay = surface * (0.36 + 0.82 * sunDiff)
                    + surface * vec3(0.16, 0.42, 0.96) * engineGlowSide * 0.58;

        vec3 halfV = normalize(sunDir + vec3(0.0, 0.0, 1.0));
        float spec = pow(max(0.0, dot(N, halfV)), 22.0) * (1.0 - landMask) * sunDiff * 0.22;
        litDay += vec3(0.72, 0.84, 1.0) * spec;

        float cityNoise = pow(noise3(p * 34.0 + vec3(2.4, 5.1, 1.3)), 5.8);
        float cityMask = landMask * smoothstep(0.02, 0.52, p.x) * smoothstep(0.52, -0.05, abs(p.y));
        litDay += vec3(1.0, 0.68, 0.34) * cityNoise * cityMask * 1.75;

        vec3 clP = p * 3.8 + vec3(u_time * 0.022, 0.0, 0.0);
        float clWarp = fbm3(clP * 1.45);
        float clouds = fbm3(clP + vec3(clWarp * 0.9, -clWarp * 0.6, 0.4));
        float bowCap = smoothstep(-0.46, -0.78, p.x) * exp(-p.y * p.y * 5.6) * smoothstep(0.22, 0.58, clouds);
        float eqSwirl = exp(-p.y * p.y * 6.4) * smoothstep(0.36, -0.58, p.x);
        float cloudWisps = smoothstep(0.46, 0.78, clouds) * (0.24 + 0.76 * eqSwirl);
        float frostGlitter = pow(noise3(p * 48.0 + vec3(u_time * 0.05, 0.0, 0.0)), 4.4) * eqSwirl * smoothstep(0.30, 0.64, clouds);

        vec3 cloudCol = mix(vec3(0.56, 0.68, 0.90), vec3(0.95, 0.97, 1.0), 0.38 + 0.62 * sunDiff);
        litDay = mix(litDay, cloudCol, clamp(bowCap * 0.88 + cloudWisps * 0.58, 0.0, 0.90));
        litDay += vec3(0.92, 0.96, 1.0) * frostGlitter * 1.10;

        vec3 ringN = normalize(vec3(0.935, 0.0, -0.355));
        vec3 ringU = normalize(vec3(0.355, 0.0, 0.935));
        vec3 ringV = vec3(0.0, 1.0, 0.0);
        vec3 steering = evalSteeringRing(p, ringN, ringU, ringV, 52.0, 0.0, 0.0, 0.92, u_time, u_power)
                      + evalSteeringRing(p, ringN, ringU, ringV, 52.0, 0.036, 0.5, 0.40, u_time, u_power);
        vec3 rearThrusters = evalRearPropulsionEngines(p, ringN, landMask, u_time, u_power) * 0.96;
        litDay += steering + rearThrusters;

        float limbEngBand = smoothstep(0.56, 0.92, p.x);
        float limbStreaks = pow(1.0 - abs(fbm3(vec3(p.x * 5.2 - u_time * 0.85, p.y * 28.0, p.z * 6.0)) * 2.0 - 1.0), 2.8);
        litDay += mix(royalBlue, iceSilk, 0.45) * limbEngBand * (0.20 + 0.82 * limbStreaks) * (0.70 + 0.30 * u_power);

        // 浅色底最外缘压一圈极细钴蓝大气边界，让左侧雪白云盖与浅灰背景利落分层
        float fresnel = 1.0 - z;
        float outerEdge = smoothstep(0.76, 0.985, r);
        litDay = mix(litDay, vec3(0.10, 0.32, 0.68), outerEdge * 0.52);
        float rightRim = pow(fresnel, 2.4) * smoothstep(0.08, 0.86, N.x);
        litDay += vec3(0.24, 0.58, 1.0) * rightRim * 0.85;

        planetCol = vec3(1.0) - exp(-litDay * 1.24);
        planetA = smoothstep(1.0, 0.965, r);
      }

      float combinedA = (planetA + wakeA * (1.0 - planetA)) * vig * fadeMode;
      vec3 combinedRgb = (planetCol * planetA + outBgCol * wakeA * (1.0 - planetA)) / max(0.0001, planetA + wakeA * (1.0 - planetA));
      gl_FragColor = vec4(combinedRgb * combinedA, combinedA);
      return;
    }

    col *= fadeMode;
    col = vec3(1.0) - exp(-col * 1.16);
    col *= vig;
    float alpha = clamp(max(col.r, max(col.g, col.b)) * 1.75, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
`

// 实时 32,000 GPU 3D 纯粒子构成流浪地球着色器（零底图作弊：22,600 颗斐波那契球面地形/大洋/云层/远星实体粒子 + 9,400 颗引擎火炬与 16 股编织丝绸彗尾发光粒子）
const UEG_OPS_PT_VERT_SRC = `
  precision highp float;
  attribute vec4 a_p0;
  attribute vec4 a_p1;
  attribute vec3 a_col;
  uniform vec2 u_res;
  uniform float u_dpr;
  uniform float u_time;
  uniform float u_power;
  uniform float u_yaw;
  uniform float u_pitch;
  uniform float u_mode;
  uniform float u_light;
  varying vec3 v_col;
  varying float v_alpha;
  varying float v_sharp;

  void main() {
    float aspect = u_res.x / max(u_res.y, 1.0);
    float R = min(0.355, aspect * 0.215);
    vec2 center = vec2(-min(aspect, 1.92) * 0.11, 0.0);

    // 与写实着色器 toLocal = rotX * rotY 精确互逆的世界变换：rotY(-u_yaw) * rotX(-u_pitch)
    float cy = cos(-u_yaw), sy = sin(-u_yaw);
    float cp = cos(-u_pitch), spx = sin(-u_pitch);
    mat3 invY = mat3(cy, 0.0, sy, 0.0, 1.0, 0.0, -sy, 0.0, cy);
    mat3 invX = mat3(1.0, 0.0, 0.0, 0.0, cp, -spx, 0.0, spx, cp);
    mat3 toWorld = invY * invX;

    float kind = a_p1.x;
    float seed = a_p1.y;
    float baseSz = a_p1.z;
    float flag = a_p1.w;

    // 模式切换时的 3D 星尘旋涡变形波
    float morphWave = sin(clamp(u_mode, 0.0, 1.0) * 3.14159265);
    float twinkle = 0.80 + 0.20 * sin(u_time * (2.0 + seed * 3.8) + seed * 58.0);
    vec3 col = a_col;
    vec3 w = vec3(0.0);
    float alpha = 0.0;
    float ptSize = baseSz;
    float sharp = 0.0;

    if (kind < 0.5) {
      // 0: 纯粒子构成的实体 3D 地球（22,000 颗斐波那契致密地形/海洋/冰云/城市粒子，带真实 3D 光照与背面剔除）
      vec3 pLoc = a_p0.xyz;
      if (flag > 0.5) {
        // 浮层冰云极缓慢漂移
        float spin = u_time * 0.024;
        float cs = cos(spin), ss = sin(spin);
        pLoc = vec3(pLoc.x * cs + pLoc.z * ss, pLoc.y, -pLoc.x * ss + pLoc.z * cs);
      }
      vec3 rotN = toWorld * pLoc;
      vec3 rotP = rotN * a_p0.w;
      vec3 swirlDir = normalize(vec3(-rotP.z, (seed - 0.5) * 0.7, rotP.x) + vec3(0.001));
      w = rotP + (swirlDir * 0.24 + rotN * (0.09 + 0.14 * seed)) * morphWave;

      // 实体粒子星球：背面半球自然遮挡，避免前后杂乱叠成空壳网格
      float frontVis = smoothstep(-0.08, 0.10, rotN.z);
      if (frontVis <= 0.005) {
        gl_Position = vec4(2.0, 2.0, 1.0, 1.0);
        gl_PointSize = 0.0;
        v_col = vec3(0.0);
        v_alpha = 0.0;
        v_sharp = 1.0;
        return;
      }

      // 与写实模式同源的电影级 3D 球面光影：左侧远日漫反射 + 锐利左缘月牙边 + 右缘电光蓝反光
      vec3 sunDir = normalize(vec3(-0.88, 0.04, 0.47));
      float sunDiff = smoothstep(-0.42, 0.86, dot(rotN, sunDir));
      float engSide = smoothstep(-0.06, 0.80, rotN.x);
      float fresnel = pow(1.0 - clamp(rotN.z, 0.0, 1.0), 2.5);
      float leftRim = fresnel * smoothstep(-0.15, 0.72, -rotN.x);
      float rightRim = fresnel * smoothstep(0.05, 0.85, rotN.x);

      // 区分普通地表粒子与自发光暖金城市粒子（flag < -0.5 代表夜间地下城暖金微粒）
      if (flag < -0.5) {
        col = u_light > 0.5 ? vec3(0.84, 0.46, 0.10) : a_col * (0.72 + 0.28 * twinkle);
        alpha = frontVis * 0.86;
      } else if (u_light > 0.5) {
        // 浅灰模式：加深钴蓝大洋与轮廓边缘墨度，让 22,600 颗粒子在浅底上立体清晰、不融白
        vec3 dayBase = a_col * vec3(0.62, 0.72, 0.88);
        col = dayBase * (0.42 + 0.78 * sunDiff) + vec3(0.08, 0.30, 0.72) * engSide * 0.36;
        col = mix(col, vec3(0.06, 0.24, 0.58), fresnel * 0.74);
        col = mix(col, vec3(0.14, 0.42, 0.82), rightRim * 0.55);
        alpha = frontVis * (0.86 + 0.14 * twinkle);
      } else {
        col = a_col * (0.30 + 0.92 * sunDiff) + a_col * vec3(0.20, 0.46, 1.0) * engSide * 0.64;
        col += vec3(0.94, 0.95, 1.0) * leftRim * 1.15;
        col += vec3(0.30, 0.64, 1.0) * rightRim * (1.05 + 0.30 * u_power);
        alpha = frontVis * (0.78 + 0.22 * twinkle);
      }
      ptSize = baseSz * (0.88 + 0.20 * clamp(rotN.z, 0.0, 1.0) + 0.18 * fresnel) * (u_light > 0.5 ? 1.08 : 1.0);
      sharp = 1.0;
    } else if (kind < 2.5) {
      // 2: 右侧弧形行星发动机群火炬粒子与短尾喷焰（细锐针尖星芒，背面被地球实体精确遮挡）
      vec3 baseP = a_p0.xyz;
      float spPhase = a_p0.w;
      float isSpark = step(0.001, spPhase);
      vec3 pLoc = baseP;
      float lifeFade = 1.0;
      if (isSpark > 0.5) {
        float life = fract(spPhase + u_time * (0.58 + 0.42 * seed) * (0.78 + 0.44 * u_power));
        vec3 jetDir = normalize(vec3(0.90, (seed - 0.5) * 0.24, -0.20 + (fract(seed * 7.3) - 0.5) * 0.28));
        pLoc = baseP + jetDir * (life * (0.18 + 0.14 * u_power));
        lifeFade = smoothstep(0.0, 0.10, life) * smoothstep(1.0, 0.15, life);
        col = u_light > 0.5
          ? mix(vec3(0.05, 0.30, 0.78), vec3(0.18, 0.52, 0.92), life)
          : mix(vec3(1.0, 0.99, 1.0), vec3(0.24, 0.62, 1.0), life);
        ptSize = baseSz * (1.0 - 0.40 * life);
      } else {
        col = u_light > 0.5
          ? mix(vec3(0.06, 0.28, 0.74), vec3(0.22, 0.58, 0.98), 0.45 + 0.55 * twinkle)
          : mix(vec3(0.35, 0.74, 1.0), vec3(1.0, 0.99, 1.0), 0.50 + 0.50 * twinkle);
        ptSize = baseSz * (0.90 + 0.26 * u_power);
      }
      w = toWorld * pLoc;
      w += normalize(w + vec3(0.001)) * morphWave * 0.18;
      float frontVis = smoothstep(-0.08, 0.12, w.z);
      alpha = frontVis * lifeFade * (0.72 + 0.34 * u_power) * (0.78 + 0.22 * twinkle);
    } else if (kind < 3.5) {
      // 3: 16 股编织 3D 丝绸流线粒子彗尾（7,200 颗，从地球南北极与右缘流向右方，经过地球背面时自动遮挡）
      float spawnY = a_p0.x;
      float spawnZ = a_p0.y;
      float phase0 = a_p0.z;
      float ribId  = a_p0.w;

      float speed = (0.14 + 0.15 * seed) * (0.78 + 0.48 * u_power);
      float life = fract(phase0 + u_time * speed);

      float rYZ2 = spawnY * spawnY + spawnZ * spawnZ;
      float spawnX = sqrt(max(0.0, 1.02 - min(1.01, rYZ2))) * (0.28 + 0.72 * fract(seed * 13.7));
      float xPos = mix(spawnX, 2.74, pow(life, 1.06));

      float taper = mix(1.05, 0.36, smoothstep(0.04, 0.96, life));
      float ribPhase = ribId * 6.2831853;
      float waveY = sin(xPos * 2.45 - u_time * 1.45 + ribPhase) * 0.15 * smoothstep(0.0, 0.42, life)
                  + sin(xPos * 5.0 - u_time * 2.30 + ribPhase * 2.3) * 0.05 * life
                  + (seed - 0.5) * 0.075 * life;
      float waveZ = cos(xPos * 2.05 - u_time * 1.22 + ribPhase) * 0.18 * smoothstep(0.0, 0.50, life);
      vec3 tailLoc = vec3(xPos, spawnY * taper + waveY, spawnZ * taper + waveZ);
      tailLoc.x += morphWave * (0.26 + 0.22 * seed);
      w = toWorld * tailLoc;

      // 落在地球背面投影区内的尾流粒子被实体粒子地球自然遮挡
      float behindPlanet = step(length(w.xy), 0.985) * smoothstep(0.06, -0.10, w.z);
      float lifeEnv = smoothstep(0.0, 0.08, life) * smoothstep(1.0, 0.55, life);
      if (u_light > 0.5) {
        col = mix(vec3(0.06, 0.28, 0.70), vec3(0.22, 0.52, 0.90), smoothstep(0.08, 0.74, life));
        if (flag > 0.5) col = mix(col, vec3(0.04, 0.20, 0.56), 0.45);
        alpha = (1.0 - behindPlanet) * lifeEnv * (0.34 + 0.42 * twinkle) * (0.86 + 0.26 * u_power);
      } else {
        col = mix(vec3(0.88, 0.94, 1.0), vec3(0.18, 0.44, 1.0), smoothstep(0.08, 0.68, life));
        if (flag > 0.5) col = mix(col, vec3(0.96, 0.98, 1.0), 0.52);
        alpha = (1.0 - behindPlanet) * lifeEnv * (0.26 + 0.42 * twinkle) * (0.84 + 0.30 * u_power);
      }
      ptSize = baseSz * (1.10 - 0.36 * life);
    } else {
      // 4: 左鼻激波冰霜飞溅微尘 + 深空星尘
      vec3 pLoc = a_p0.xyz;
      float phase0 = a_p0.w;
      if (flag > 0.5) {
        float life = fract(phase0 + u_time * (0.22 + 0.18 * seed));
        pLoc.x -= life * 0.25;
        pLoc.y += (seed - 0.5) * life * 0.16;
        w = toWorld * pLoc;
        float behindPlanet = step(length(w.xy), 0.985) * smoothstep(0.06, -0.10, w.z);
        if (u_light > 0.5) col = vec3(0.14, 0.40, 0.78);
        alpha = (1.0 - behindPlanet) * smoothstep(0.0, 0.18, life) * smoothstep(1.0, 0.22, life) * (u_light > 0.5 ? 0.52 : 0.72) * twinkle;
      } else {
        w = pLoc;
        w.y += sin(u_time * 0.4 + seed * 30.0) * 0.014;
        alpha = u_light > 0.5 ? 0.0 : (0.28 + 0.44 * twinkle);
      }
      ptSize = baseSz;
    }

    // 温和 3D 透视投影（与写实着色器 1:1 对齐）+ 硬件 Z 深度（前近后远）
    float persp = 4.4 / max(1.6, 4.4 - w.z * 0.78);
    vec2 uvPos = center + w.xy * R * persp;
    vec2 ndc = vec2(uvPos.x / (0.5 * aspect), uvPos.y * 2.0);
    float zNdc = clamp(-w.z * 0.22, -0.94, 0.94);

    float edgeVig = 1.0 - smoothstep(0.76, 1.0, length(ndc * vec2(0.97, 0.99)));
    float finalAlpha = alpha * edgeVig * smoothstep(0.0, 0.78, u_mode);

    gl_Position = vec4(ndc, zNdc, 1.0);
    gl_PointSize = clamp(ptSize * u_dpr * persp * (0.92 + 0.16 * u_mode), 1.0, 7.5);
    v_col = col;
    v_alpha = clamp(finalAlpha, 0.0, 1.0);
    v_sharp = sharp;
  }
`

const UEG_OPS_PT_FRAG_SRC = `
  precision highp float;
  uniform float u_light;
  varying vec3 v_col;
  varying float v_alpha;
  varying float v_sharp;
  void main() {
    vec2 c = gl_PointCoord - vec2(0.5);
    float d2 = dot(c, c) * 4.0;
    if (d2 > 1.0) discard;
    if (v_sharp > 0.5) {
      // 实体微粒：锐利微圆颗粒核心 + 柔滑反走样边缘，清晰看出整个地球由致密立体微粒组成
      float disc = smoothstep(1.0, 0.22, d2);
      float a = clamp(disc * v_alpha, 0.0, 1.0);
      gl_FragColor = vec4(v_col * a, a);
    } else if (u_light > 0.5) {
      // 浅色日间模式：使用预乘 Alpha 蓝图墨迹粒子，告别加法混合在白底上的发白消失
      float core = exp(-d2 * 6.2);
      float halo = pow(1.0 - d2, 2.2) * 0.46;
      float a = clamp((core + halo) * v_alpha, 0.0, 0.92);
      gl_FragColor = vec4(v_col * a, a);
    } else {
      // 发光等离子与星绸微粒：针尖炽核 + 丝滑高斯散景微晕
      float core = exp(-d2 * 8.4);
      float halo = pow(1.0 - d2, 2.6) * 0.42;
      float inten = (core + halo) * v_alpha;
      vec3 rgb = v_col * inten;
      float a = clamp(max(rgb.r, max(rgb.g, rgb.b)) * 1.35, 0.0, 1.0);
      gl_FragColor = vec4(rgb, a);
    }
  }
`

// 一次性生成 32,000 颗 3D GPU 粒子数据（前 22,600 颗斐波那契致密实体地球+远星粒子，后 9,400 颗发光引擎火炬+16股丝绸彗尾粒子；11 floats/pt）
function buildUegOpsParticleData() {
  const TOTAL = 32000
  const STRIDE = 11
  const out = new Float32Array(TOTAL * STRIDE)
  let cursor = 0
  let rngState = 0x550C2075
  const rand = () => {
    rngState = (rngState + 0x6D2B79F5) | 0
    let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  const fract = (x) => x - Math.floor(x)
  const hash3 = (x, y, z) => {
    let px = fract(x * 0.1031)
    let py = fract(y * 0.1031)
    let pz = fract(z * 0.1031)
    const d = px * (py + 33.33) + py * (pz + 33.33) + pz * (px + 33.33)
    px += d; py += d; pz += d
    return fract((px + py) * pz)
  }
  const noise3 = (x, y, z) => {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z)
    let fx = x - ix, fy = y - iy, fz = z - iz
    fx = fx * fx * (3 - 2 * fx)
    fy = fy * fy * (3 - 2 * fy)
    fz = fz * fz * (3 - 2 * fz)
    const n000 = hash3(ix, iy, iz), n100 = hash3(ix + 1, iy, iz)
    const n010 = hash3(ix, iy + 1, iz), n110 = hash3(ix + 1, iy + 1, iz)
    const n001 = hash3(ix, iy, iz + 1), n101 = hash3(ix + 1, iy, iz + 1)
    const n011 = hash3(ix, iy + 1, iz + 1), n111 = hash3(ix + 1, iy + 1, iz + 1)
    const nx00 = n000 + (n100 - n000) * fx
    const nx10 = n010 + (n110 - n010) * fx
    const nx01 = n001 + (n101 - n001) * fx
    const nx11 = n011 + (n111 - n011) * fx
    const nxy0 = nx00 + (nx10 - nx00) * fy
    const nxy1 = nx01 + (nx11 - nx01) * fy
    return nxy0 + (nxy1 - nxy0) * fz
  }
  const fbm3 = (x, y, z) => {
    let v = 0, a = 0.52
    let px = x, py = y, pz = z
    for (let i = 0; i < 4; i += 1) {
      v += a * noise3(px, py, pz)
      px = px * 2.03 + 13.7
      py = py * 2.03 + 7.1
      pz = pz * 2.03 + 19.3
      a *= 0.5
    }
    return v
  }
  const smoothstep = (e0, e1, x) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)
  }
  const mix = (a, b, t) => a + (b - a) * t
  const pushPt = (p0x, p0y, p0z, p0w, kind, seed, size, flag, r, g, b) => {
    if (cursor >= TOTAL) return
    const o = cursor * STRIDE
    out[o] = p0x; out[o + 1] = p0y; out[o + 2] = p0z; out[o + 3] = p0w
    out[o + 4] = kind; out[o + 5] = seed; out[o + 6] = size; out[o + 7] = flag
    out[o + 8] = r; out[o + 9] = g; out[o + 10] = b
    cursor += 1
  }

  // ═══ PASS 2A：实体纯粒子地球（22,000 颗斐波那契均布微粒） ═══
  const EARTH_N = 22000
  const GOLDEN = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < EARTH_N; i += 1) {
    const y0 = 1 - ((i + 0.5) / EARTH_N) * 2
    const radXZ = Math.sqrt(Math.max(0, 1 - y0 * y0))
    const phi = GOLDEN * i
    // 极细微有机抖动打破机械网格感，同时保持整球 100% 均匀致密无空洞
    let x = Math.cos(phi) * radXZ + (rand() - 0.5) * 0.008
    let y = y0 + (rand() - 0.5) * 0.008
    let z = Math.sin(phi) * radXZ + (rand() - 0.5) * 0.008
    const invL = 1 / Math.hypot(x, y, z)
    x *= invL; y *= invL; z *= invL

    // 精确复刻写实版“再见太阳系”地表：大洋、南北大陆浮雕、左鼻雪白云盖、中纬冰云、暗面暖金城市
    const cw = fbm3(x * 3.1 + 1.8, y * 3.1 - 0.7, z * 3.1 + 1.2)
    const elev = fbm3(x * 2.25 + cw * 0.85, y * 2.25 - cw * 0.55, z * 2.25 + 0.35)
    const nb = smoothstep(0.32, 0.78, y) * smoothstep(-0.35, 0.35, x + 0.15) * 0.14
    const sb = smoothstep(-0.36, -0.76, y) * smoothstep(0.45, -0.25, Math.abs(x - 0.04)) * 0.16
    const land = smoothstep(0.495, 0.55, elev + nb + sb)
    const relief = fbm3(x * 8.4 + 4.1, y * 8.4 + 2.3, z * 8.4 - 1.7)
    const oceanVar = fbm3(x * 3.6, y * 3.6, z * 3.6)

    // 海洋粒子与大陆粒子真实配色
    const ocR = mix(0.06, 0.15, oceanVar)
    const ocG = mix(0.15, 0.32, oceanVar)
    const ocB = mix(0.48, 0.78, oceanVar)
    const coldMix = 0.24 + smoothstep(0.55, 0.88, Math.abs(y)) * 0.34
    const lnR = mix(mix(0.28, 0.56, relief), 0.32, coldMix)
    const lnG = mix(mix(0.23, 0.45, relief), 0.42, coldMix)
    const lnB = mix(mix(0.25, 0.42, relief), 0.66, coldMix)

    let rCol = mix(ocR, lnR, land)
    let gCol = mix(ocG, lnG, land)
    let bCol = mix(ocB, lnB, land)
    let shellR = 1.0 + land * (0.012 + relief * 0.018)
    let flag = 0.0
    let sz = land > 0.5 ? (1.10 + rand() * 0.52) : (0.95 + rand() * 0.42)

    // 左侧雪白冰封云盖 & 中纬冰霜旋云（抬升粒子半径形成立体云粒子层）
    const clW = fbm3(x * 5.2, y * 5.2, z * 5.2)
    const clouds = fbm3(x * 3.8 + clW * 0.9, y * 3.8 - clW * 0.6, z * 3.8 + 0.4)
    const bowCap = smoothstep(-0.46, -0.80, x) * Math.exp(-y * y * 5.2) * smoothstep(0.24, 0.60, clouds)
    const eqSwirl = Math.exp(-y * y * 6.0) * smoothstep(0.36, -0.58, x) * smoothstep(0.48, 0.76, clouds)
    const cloudAmt = Math.min(1, bowCap * 1.05 + eqSwirl * 0.86)
    if (cloudAmt > 0.16) {
      const wMix = smoothstep(0.16, 0.88, cloudAmt) * (0.62 + 0.38 * rand())
      rCol = mix(rCol, 0.86, wMix)
      gCol = mix(gCol, 0.92, wMix)
      bCol = mix(bCol, 1.00, wMix)
      shellR = Math.max(shellR, 1.018 + wMix * 0.022)
      sz = Math.max(sz, 0.98 + wMix * 0.42)
      if (wMix > 0.58) flag = 1.0
    } else if (land > 0.56 && x > 0.12 && x < 0.62 && Math.abs(y) < 0.42) {
      // 暗面大陆极克制暖琥珀地下城微光点（稀疏精致，绝不喧宾夺主）
      const cityN = Math.pow(noise3(x * 36 + 2.4, y * 36 + 5.1, z * 36 + 1.3), 5.4)
      if (cityN > 0.24 && rand() < 0.42) {
        rCol = 0.96; gCol = 0.66; bCol = 0.34
        shellR += 0.006
        sz = 0.85 + rand() * 0.35
        flag = -1.0
      }
    }

    pushPt(x, y, z, shellR, 0, rand(), sz, flag, rCol, gCol, bCol)
  }
  const bodyCount = cursor

  // ═══ PASS 2B：加法发光粒子（规律赤道转向环 + 右后推进半球细密引擎群 + 16 股丝绸彗尾 + 左鼻冰霜） ═══
  const rN = [0.935, 0, -0.355]
  const rU = [0.355, 0, 0.935]
  const steeringStations = []
  // 主环 52 座等距规律转向发动机 + 后侧半相位副环（零前侧溢散）
  for (let s = 0; s < 52; s += 1) {
    const ang = (s / 52) * Math.PI * 2
    const ca = Math.cos(ang), sa = Math.sin(ang)
    const x = rU[0] * ca, y = sa, z = rU[2] * ca
    const invL = 1 / Math.hypot(x, y, z)
    steeringStations.push([x * invL, y * invL, z * invL, 1.0])

    const ang2 = ((s + 0.5) / 52) * Math.PI * 2
    const ca2 = Math.cos(ang2), sa2 = Math.sin(ang2)
    const x2 = rU[0] * ca2 + rN[0] * 0.036
    const z2 = rU[2] * ca2 + rN[2] * 0.036
    const invL2 = 1 / Math.hypot(x2, sa2, z2)
    steeringStations.push([x2 * invL2, sa2 * invL2, z2 * invL2, 0.62])
  }

  // 右后推进半球细密繁星引擎群（严格限制 dot(p, rN) > 0.08 且落在陆地上，前半球绝对零引擎）
  const landStations = []
  let tries = 0
  while (landStations.length < 280 && tries < 6000) {
    tries += 1
    const u = rand() * 2 - 1
    const th = rand() * Math.PI * 2
    const rad = Math.sqrt(Math.max(0, 1 - u * u))
    const x = rad * Math.cos(th)
    const y = u
    const z = rad * Math.sin(th)
    const rearDepth = x * rN[0] + z * rN[2]
    if (rearDepth < 0.08) continue
    const cw = fbm3(x * 3.1 + 1.8, y * 3.1 - 0.7, z * 3.1 + 1.2)
    const elev = fbm3(x * 2.25 + cw * 0.85, y * 2.25 - cw * 0.55, z * 2.25 + 0.35)
    const nb = smoothstep(0.32, 0.78, y) * smoothstep(-0.35, 0.35, x + 0.15) * 0.14
    const sb = smoothstep(-0.36, -0.76, y) * smoothstep(0.45, -0.25, Math.abs(x - 0.04)) * 0.16
    const land = smoothstep(0.495, 0.55, elev + nb + sb)
    if (land < 0.48) continue
    const cluster = fbm3(x * 4.8 + 1.7, y * 4.8 - 2.3, z * 4.8 + 0.9)
    if (cluster < 0.34) continue
    landStations.push([x, y, z, 0.62 + 0.32 * Math.min(1, rearDepth * 1.4)])
  }

  const allEngines = steeringStations.concat(landStations)
  for (let i = 0; i < 2400; i += 1) {
    const st = allEngines[i % allEngines.length]
    const isSpark = i >= 1320
    const spread = isSpark ? 0.014 : 0.008
    const x = st[0] + (rand() - 0.5) * spread
    const y = st[1] + (rand() - 0.5) * spread
    const z = st[2] + (rand() - 0.5) * spread
    const invL = 1 / Math.hypot(x, y, z)
    const rad = 1.028 + rand() * 0.012
    const wt = st[3]
    pushPt(
      x * invL * rad, y * invL * rad, z * invL * rad,
      isSpark ? (0.01 + rand() * 0.99) : 0.0,
      2, rand(),
      (isSpark ? (1.05 + rand() * 0.78) : (1.42 + rand() * 1.15)) * wt,
      0.0, 0.42, 0.80, 1.0,
    )
  }

  // 16 股编织 3D 丝绸流线粒子彗尾（7,000 颗）
  const RIBBONS = 16
  for (let i = 0; i < 7000; i += 1) {
    const rib = i % RIBBONS
    const ribNorm = rib / RIBBONS
    const bandT = (rib / (RIBBONS - 1)) * 2 - 1
    const yBias = Math.sign(bandT) * Math.pow(Math.abs(bandT), 0.80) * 1.01
    const tight = rand() < 0.66
    const sy = Math.max(-1.05, Math.min(1.05, yBias + (rand() - 0.5) * (tight ? 0.042 : 0.145)))
    const maxZ = Math.sqrt(Math.max(0.04, 1.04 - sy * sy))
    const sz = (rand() * 2 - 1) * maxZ * (tight ? 0.48 : 0.82)
    const brightCrest = tight && rand() < 0.50
    pushPt(
      sy, sz, rand(), ribNorm,
      3, rand(),
      brightCrest ? (0.92 + rand() * 0.82) : (0.72 + rand() * 0.65),
      brightCrest ? 1.0 : 0.0,
      0.35, 0.68, 1.0,
    )
  }

  // 左前缘激波冰霜飞溅微粒（440 颗）+ 远景星尘（160 颗）
  for (let i = 0; i < 440; i += 1) {
    const ang = (rand() - 0.5) * 1.15
    const rad = 1.01 + rand() * 0.06
    pushPt(-Math.cos(ang) * rad, Math.sin(ang) * rad * 0.78, (rand() - 0.5) * 0.42, rand(), 4, rand(), 0.75 + rand() * 0.80, 1.0, 0.92, 0.95, 1.0)
  }
  for (let i = 0; i < 160; i += 1) {
    if (i < 48) {
      const rSun = Math.pow(rand(), 2.5) * 0.22
      const th = rand() * Math.PI * 2
      pushPt(-1.74 + Math.cos(th) * rSun, 0.05 + Math.sin(th) * rSun, -0.4, rand(), 4, rand(), 0.72 + rand() * 0.82, 0.0, 0.90, 0.88, 1.0)
    } else {
      pushPt((rand() - 0.45) * 5.2, (rand() - 0.5) * 2.8, (rand() - 0.5) * 1.6, rand(), 4, rand(), 0.68 + rand() * 0.62, 0.0, 0.68, 0.82, 1.0)
    }
  }

  return { data: out, bodyCount, glowCount: cursor - bodyCount }
}
