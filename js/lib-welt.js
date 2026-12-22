// Paper Shaders „Mesh Gradient“ 0.0.84, https://github.com/paper-design/shaders, Apache-2.0, © Paper. Gebündelt aus design-lebendig/welt.js, Auflösung begrenzt (weiche Farben brauchen keine volle).
var U=`#version 300 es
precision mediump float;

layout(location = 0) in vec4 a_position;

uniform vec2 u_resolution;
uniform float u_pixelRatio;
uniform float u_imageAspectRatio;
uniform float u_originX;
uniform float u_originY;
uniform float u_worldWidth;
uniform float u_worldHeight;
uniform float u_fit;
uniform float u_scale;
uniform float u_rotation;
uniform float u_offsetX;
uniform float u_offsetY;

out vec2 v_objectUV;
out vec2 v_objectBoxSize;
out vec2 v_responsiveUV;
out vec2 v_responsiveBoxGivenSize;
out vec2 v_patternUV;
out vec2 v_patternBoxSize;
out vec2 v_imageUV;

vec3 getBoxSize(float boxRatio, vec2 givenBoxSize) {
  vec2 box = vec2(0.);
  // fit = none
  box.x = boxRatio * min(givenBoxSize.x / boxRatio, givenBoxSize.y);
  float noFitBoxWidth = box.x;
  if (u_fit == 1.) { // fit = contain
    box.x = boxRatio * min(u_resolution.x / boxRatio, u_resolution.y);
  } else if (u_fit == 2.) { // fit = cover
    box.x = boxRatio * max(u_resolution.x / boxRatio, u_resolution.y);
  }
  box.y = box.x / boxRatio;
  return vec3(box, noFitBoxWidth);
}

void main() {
  gl_Position = a_position;

  vec2 uv = gl_Position.xy * .5;
  vec2 boxOrigin = vec2(.5 - u_originX, u_originY - .5);
  vec2 givenBoxSize = vec2(u_worldWidth, u_worldHeight);
  givenBoxSize = max(givenBoxSize, vec2(1.)) * u_pixelRatio;
  float r = u_rotation * 3.14159265358979323846 / 180.;
  mat2 graphicRotation = mat2(cos(r), sin(r), -sin(r), cos(r));
  vec2 graphicOffset = vec2(-u_offsetX, u_offsetY);


  // ===================================================

  float fixedRatio = 1.;
  vec2 fixedRatioBoxGivenSize = vec2(
  (u_worldWidth == 0.) ? u_resolution.x : givenBoxSize.x,
  (u_worldHeight == 0.) ? u_resolution.y : givenBoxSize.y
  );

  v_objectBoxSize = getBoxSize(fixedRatio, fixedRatioBoxGivenSize).xy;
  vec2 objectWorldScale = u_resolution.xy / v_objectBoxSize;

  v_objectUV = uv;
  v_objectUV *= objectWorldScale;
  v_objectUV += boxOrigin * (objectWorldScale - 1.);
  v_objectUV += graphicOffset;
  v_objectUV /= u_scale;
  v_objectUV = graphicRotation * v_objectUV;

  // ===================================================

  v_responsiveBoxGivenSize = vec2(
  (u_worldWidth == 0.) ? u_resolution.x : givenBoxSize.x,
  (u_worldHeight == 0.) ? u_resolution.y : givenBoxSize.y
  );
  float responsiveRatio = v_responsiveBoxGivenSize.x / v_responsiveBoxGivenSize.y;
  vec2 responsiveBoxSize = getBoxSize(responsiveRatio, v_responsiveBoxGivenSize).xy;
  vec2 responsiveBoxScale = u_resolution.xy / responsiveBoxSize;

  #ifdef ADD_HELPERS
  v_responsiveHelperBox = uv;
  v_responsiveHelperBox *= responsiveBoxScale;
  v_responsiveHelperBox += boxOrigin * (responsiveBoxScale - 1.);
  #endif

  v_responsiveUV = uv;
  v_responsiveUV *= responsiveBoxScale;
  v_responsiveUV += boxOrigin * (responsiveBoxScale - 1.);
  v_responsiveUV += graphicOffset;
  v_responsiveUV /= u_scale;
  v_responsiveUV.x *= responsiveRatio;
  v_responsiveUV = graphicRotation * v_responsiveUV;
  v_responsiveUV.x /= responsiveRatio;

  // ===================================================

  float patternBoxRatio = givenBoxSize.x / givenBoxSize.y;
  vec2 patternBoxGivenSize = vec2(
  (u_worldWidth == 0.) ? u_resolution.x : givenBoxSize.x,
  (u_worldHeight == 0.) ? u_resolution.y : givenBoxSize.y
  );
  patternBoxRatio = patternBoxGivenSize.x / patternBoxGivenSize.y;

  vec3 boxSizeData = getBoxSize(patternBoxRatio, patternBoxGivenSize);
  v_patternBoxSize = boxSizeData.xy;
  float patternBoxNoFitBoxWidth = boxSizeData.z;
  vec2 patternBoxScale = u_resolution.xy / v_patternBoxSize;

  v_patternUV = uv;
  v_patternUV += graphicOffset / patternBoxScale;
  v_patternUV += boxOrigin;
  v_patternUV -= boxOrigin / patternBoxScale;
  v_patternUV *= u_resolution.xy;
  v_patternUV /= u_pixelRatio;
  if (u_fit > 0.) {
    v_patternUV *= (patternBoxNoFitBoxWidth / v_patternBoxSize.x);
  }
  v_patternUV /= u_scale;
  v_patternUV = graphicRotation * v_patternUV;
  v_patternUV += boxOrigin / patternBoxScale;
  v_patternUV -= boxOrigin;
  // x100 is a default multiplier between vertex and fragmant shaders
  // we use it to avoid UV presision issues
  v_patternUV *= .01;

  // ===================================================

  vec2 imageBoxSize;
  if (u_fit == 1.) { // contain
    imageBoxSize.x = min(u_resolution.x / u_imageAspectRatio, u_resolution.y) * u_imageAspectRatio;
  } else if (u_fit == 2.) { // cover
    imageBoxSize.x = max(u_resolution.x / u_imageAspectRatio, u_resolution.y) * u_imageAspectRatio;
  } else {
    imageBoxSize.x = min(10.0, 10.0 / u_imageAspectRatio * u_imageAspectRatio);
  }
  imageBoxSize.y = imageBoxSize.x / u_imageAspectRatio;
  vec2 imageBoxScale = u_resolution.xy / imageBoxSize;

  v_imageUV = uv;
  v_imageUV *= imageBoxScale;
  v_imageUV += boxOrigin * (imageBoxScale - 1.);
  v_imageUV += graphicOffset;
  v_imageUV /= u_scale;
  v_imageUV.x *= u_imageAspectRatio;
  v_imageUV = graphicRotation * v_imageUV;
  v_imageUV.x /= u_imageAspectRatio;

  v_imageUV += .5;
  v_imageUV.y = 1. - v_imageUV.y;
}`;var E=1920*1080*4,m=class{parentElement;canvasElement;gl;program=null;uniformLocations={};fragmentShader;rafId=null;lastRenderTime=0;currentFrame=0;speed=0;currentSpeed=0;providedUniforms;mipmaps=[];hasBeenDisposed=!1;resolutionChanged=!0;textures=new Map;minPixelRatio;maxPixelCount;isSafari=D();uniformCache={};textureUnitMap=new Map;ownerDocument;constructor(e,t,i,s,n=0,o=0,a=2,l=E,u=[]){if(e?.nodeType===1)this.parentElement=e;else throw new Error("Paper Shaders: parent element must be an HTMLElement");if(this.ownerDocument=e.ownerDocument,!this.ownerDocument.querySelector("style[data-paper-shader]")){let x=this.ownerDocument.createElement("style");x.innerHTML=I,x.setAttribute("data-paper-shader",""),this.ownerDocument.head.prepend(x)}let c=this.ownerDocument.createElement("canvas");this.canvasElement=c,this.parentElement.prepend(c),this.fragmentShader=t,this.providedUniforms=i,this.mipmaps=u,this.currentFrame=o,this.minPixelRatio=a,this.maxPixelCount=l;let d=c.getContext("webgl2",{antialias:!1,depth:!1,stencil:!1,...s});if(!d)throw new Error("Paper Shaders: WebGL is not supported in this browser");this.gl=d,this.gl.pixelStorei(this.gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),this.initProgram(),this.setupPositionAttribute(),this.setupUniforms(),this.setUniformValues(this.providedUniforms),this.setupResizeObserver(),visualViewport?.addEventListener("resize",this.handleVisualViewportChange),this.setupIntersectionObserver(),this.setSpeed(n),this.parentElement.setAttribute("data-paper-shader",""),this.parentElement.paperShaderMount=this,this.ownerDocument.addEventListener("visibilitychange",this.handleDocumentVisibilityChange)}initProgram=()=>{let e=C(this.gl,U,this.fragmentShader);e&&(this.program=e,this.gl.useProgram(e))};setupPositionAttribute=()=>{let e=this.gl.getAttribLocation(this.program,"a_position"),t=this.gl.createBuffer();this.gl.bindBuffer(this.gl.ARRAY_BUFFER,t);let i=[-1,-1,1,-1,-1,1,-1,1,1,-1,1,1];this.gl.bufferData(this.gl.ARRAY_BUFFER,new Float32Array(i),this.gl.STATIC_DRAW),this.gl.enableVertexAttribArray(e),this.gl.vertexAttribPointer(e,2,this.gl.FLOAT,!1,0,0)};setupUniforms=()=>{let e={u_time:this.gl.getUniformLocation(this.program,"u_time"),u_pixelRatio:this.gl.getUniformLocation(this.program,"u_pixelRatio"),u_resolution:this.gl.getUniformLocation(this.program,"u_resolution")};Object.entries(this.providedUniforms).forEach(([t,i])=>{if(e[t]=this.gl.getUniformLocation(this.program,t),i instanceof HTMLImageElement){let s=`${t}AspectRatio`;e[s]=this.gl.getUniformLocation(this.program,s)}}),this.uniformLocations=e};renderScale=1;parentWidth=0;parentHeight=0;parentDevicePixelWidth=0;parentDevicePixelHeight=0;devicePixelsSupported=!1;intersectionObserver=null;isInViewport=!0;resizeObserver=null;setupResizeObserver=()=>{this.resizeObserver=new ResizeObserver(([e])=>{if(e?.borderBoxSize[0]){let t=e.devicePixelContentBoxSize?.[0];t!==void 0&&(this.devicePixelsSupported=!0,this.parentDevicePixelWidth=t.inlineSize,this.parentDevicePixelHeight=t.blockSize),this.parentWidth=e.borderBoxSize[0].inlineSize,this.parentHeight=e.borderBoxSize[0].blockSize}this.handleResize()}),this.resizeObserver.observe(this.canvasElement)};setupIntersectionObserver=()=>{let e=this.ownerDocument.defaultView;e?.IntersectionObserver&&(this.intersectionObserver=new e.IntersectionObserver(([t])=>{this.isInViewport=t?.isIntersecting??!0,this.updateCurrentSpeed()}),this.intersectionObserver.observe(this.parentElement))};handleVisualViewportChange=()=>{this.resizeObserver?.disconnect(),this.setupResizeObserver()};handleResize=()=>{let e=0,t=0,i=Math.max(1,window.devicePixelRatio),s=visualViewport?.scale??1;if(this.devicePixelsSupported){let c=Math.max(1,this.minPixelRatio/i);e=this.parentDevicePixelWidth*c*s,t=this.parentDevicePixelHeight*c*s}else{let c=Math.max(i,this.minPixelRatio)*s;if(this.isSafari){let d=W(this.ownerDocument);c*=Math.max(1,d)}e=Math.round(this.parentWidth)*c,t=Math.round(this.parentHeight)*c}let n=Math.sqrt(this.maxPixelCount)/Math.sqrt(e*t),o=Math.min(1,n),a=Math.round(e*o),l=Math.round(t*o),u=a/Math.round(this.parentWidth);(this.canvasElement.width!==a||this.canvasElement.height!==l||this.renderScale!==u)&&(this.renderScale=u,this.canvasElement.width=a,this.canvasElement.height=l,this.resolutionChanged=!0,this.gl.viewport(0,0,this.gl.canvas.width,this.gl.canvas.height),this.render(performance.now()))};render=e=>{if(this.hasBeenDisposed)return;if(this.program===null){console.warn("Tried to render before program or gl was initialized");return}let t=e-this.lastRenderTime;this.lastRenderTime=e,this.currentSpeed!==0&&(this.currentFrame+=t*this.currentSpeed),this.gl.clear(this.gl.COLOR_BUFFER_BIT),this.gl.uniform1f(this.uniformLocations.u_time,this.currentFrame*.001),this.resolutionChanged&&(this.gl.uniform2f(this.uniformLocations.u_resolution,this.gl.canvas.width,this.gl.canvas.height),this.gl.uniform1f(this.uniformLocations.u_pixelRatio,this.renderScale),this.resolutionChanged=!1),this.gl.drawArrays(this.gl.TRIANGLES,0,6),this.currentSpeed!==0?this.requestRender():this.rafId=null};requestRender=()=>{this.rafId!==null&&cancelAnimationFrame(this.rafId),this.rafId=requestAnimationFrame(this.render)};setTextureUniform=(e,t)=>{if(!t.complete||t.naturalWidth===0)throw new Error(`Paper Shaders: image for uniform ${e} must be fully loaded`);let{texture:i,textureUnit:s}=this.createTexture(e);this.gl.texImage2D(this.gl.TEXTURE_2D,0,this.gl.RGBA,this.gl.RGBA,this.gl.UNSIGNED_BYTE,t),this.mipmaps.includes(e)&&(this.gl.generateMipmap(this.gl.TEXTURE_2D),this.gl.texParameteri(this.gl.TEXTURE_2D,this.gl.TEXTURE_MIN_FILTER,this.gl.LINEAR_MIPMAP_LINEAR));let n=this.gl.getError();if(n!==this.gl.NO_ERROR||i===null){console.error("Paper Shaders: WebGL error when uploading texture:",n);return}this.textures.set(e,i);let o=this.uniformLocations[e];if(o){this.gl.uniform1i(o,s);let a=`${e}AspectRatio`,l=this.uniformLocations[a];if(l){let u=t.naturalWidth/t.naturalHeight;this.gl.uniform1f(l,u)}}};createTexture=e=>{let t=this.textures.get(e);t&&this.gl.deleteTexture(t),this.textureUnitMap.has(e)||this.textureUnitMap.set(e,this.textureUnitMap.size);let i=this.textureUnitMap.get(e);this.gl.activeTexture(this.gl.TEXTURE0+i);let s=this.gl.createTexture();return this.gl.bindTexture(this.gl.TEXTURE_2D,s),this.gl.texParameteri(this.gl.TEXTURE_2D,this.gl.TEXTURE_WRAP_S,this.gl.CLAMP_TO_EDGE),this.gl.texParameteri(this.gl.TEXTURE_2D,this.gl.TEXTURE_WRAP_T,this.gl.CLAMP_TO_EDGE),this.gl.texParameteri(this.gl.TEXTURE_2D,this.gl.TEXTURE_MIN_FILTER,this.gl.LINEAR),this.gl.texParameteri(this.gl.TEXTURE_2D,this.gl.TEXTURE_MAG_FILTER,this.gl.LINEAR),{texture:s,textureUnit:i}};areUniformValuesEqual=(e,t)=>e===t?!0:Array.isArray(e)&&Array.isArray(t)&&e.length===t.length?e.every((i,s)=>this.areUniformValuesEqual(i,t[s])):!1;setUniformValues=e=>{Object.entries(e).forEach(([t,i])=>{let s=i;if(i instanceof HTMLImageElement&&(s=`${i.src.slice(0,200)}|${i.naturalWidth}x${i.naturalHeight}`),this.areUniformValuesEqual(this.uniformCache[t],s))return;this.uniformCache[t]=s;let n=this.uniformLocations[t];if(!n){console.warn(`Uniform location for ${t} not found`);return}if(i instanceof HTMLImageElement)this.setTextureUniform(t,i);else if(Array.isArray(i)){let o=null,a=null;if(i[0]!==void 0&&Array.isArray(i[0])){let l=i[0].length;if(i.every(u=>u.length===l))o=i.flat(),a=l;else{console.warn(`All child arrays must be the same length for ${t}`);return}}else o=i,a=o.length;switch(a){case 2:this.gl.uniform2fv(n,o);break;case 3:this.gl.uniform3fv(n,o);break;case 4:this.gl.uniform4fv(n,o);break;case 9:this.gl.uniformMatrix3fv(n,!1,o);break;case 16:this.gl.uniformMatrix4fv(n,!1,o);break;default:console.warn(`Unsupported uniform array length: ${a}`)}}else typeof i=="number"?this.gl.uniform1f(n,i):typeof i=="boolean"?this.gl.uniform1i(n,i?1:0):console.warn(`Unsupported uniform type for ${t}: ${typeof i}`)})};getCurrentFrame=()=>this.currentFrame;setFrame=e=>{this.currentFrame=e,this.lastRenderTime=performance.now(),this.renderUnlessAnimating()};setSpeed=(e=1)=>{this.speed=e,this.updateCurrentSpeed()};updateCurrentSpeed=()=>{this.setCurrentSpeed(this.ownerDocument.hidden||!this.isInViewport?0:this.speed)};setCurrentSpeed=e=>{this.currentSpeed=e,this.rafId===null&&e!==0&&(this.lastRenderTime=performance.now(),this.rafId=requestAnimationFrame(this.render)),this.rafId!==null&&e===0&&(cancelAnimationFrame(this.rafId),this.rafId=null)};setMaxPixelCount=(e=E)=>{this.maxPixelCount=e,this.handleResize()};setMinPixelRatio=(e=2)=>{this.minPixelRatio=e,this.handleResize()};setUniforms=e=>{this.setUniformValues(e),this.providedUniforms={...this.providedUniforms,...e},this.renderUnlessAnimating()};renderUnlessAnimating=()=>{this.rafId===null&&this.render(performance.now())};handleDocumentVisibilityChange=()=>{this.updateCurrentSpeed()};dispose=()=>{this.hasBeenDisposed=!0,this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null),this.gl&&this.program&&(this.textures.forEach(e=>{this.gl.deleteTexture(e)}),this.textures.clear(),this.gl.deleteProgram(this.program),this.program=null,this.gl.bindBuffer(this.gl.ARRAY_BUFFER,null),this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER,null),this.gl.bindRenderbuffer(this.gl.RENDERBUFFER,null),this.gl.bindFramebuffer(this.gl.FRAMEBUFFER,null),this.gl.getError()),this.gl.getExtension("WEBGL_lose_context")?.loseContext(),this.resizeObserver&&(this.resizeObserver.disconnect(),this.resizeObserver=null),this.intersectionObserver&&(this.intersectionObserver.disconnect(),this.intersectionObserver=null),visualViewport?.removeEventListener("resize",this.handleVisualViewportChange),this.ownerDocument.removeEventListener("visibilitychange",this.handleDocumentVisibilityChange),this.uniformLocations={},this.canvasElement.remove(),delete this.parentElement.paperShaderMount}};function w(r,e,t){let i=r.createShader(e);return i?(r.shaderSource(i,t),r.compileShader(i),r.getShaderParameter(i,r.COMPILE_STATUS)?i:(console.error("An error occurred compiling the shaders: "+r.getShaderInfoLog(i)),r.deleteShader(i),null)):null}function C(r,e,t){let i=r.getShaderPrecisionFormat(r.FRAGMENT_SHADER,r.MEDIUM_FLOAT),s=i?i.precision:null;s&&s<23&&(e=e.replace(/precision\s+(lowp|mediump)\s+float;/g,"precision highp float;"),t=t.replace(/precision\s+(lowp|mediump)\s+float/g,"precision highp float").replace(/\b(uniform|varying|attribute)\s+(lowp|mediump)\s+(\w+)/g,"$1 highp $3"));let n=w(r,r.VERTEX_SHADER,e),o=w(r,r.FRAGMENT_SHADER,t);if(!n||!o)return null;let a=r.createProgram();return a?(r.attachShader(a,n),r.attachShader(a,o),r.linkProgram(a),r.getProgramParameter(a,r.LINK_STATUS)?(r.detachShader(a,n),r.detachShader(a,o),r.deleteShader(n),r.deleteShader(o),a):(console.error("Unable to initialize the shader program: "+r.getProgramInfoLog(a)),r.deleteProgram(a),r.deleteShader(n),r.deleteShader(o),null)):null}var I=`@layer paper-shaders {
  :where([data-paper-shader]) {
    isolation: isolate;
    position: relative;

    & > canvas {
      contain: strict;
      display: block;
      position: absolute;
      inset: 0;
      z-index: -1;
      width: 100%;
      height: 100%;
      border-radius: inherit;
      corner-shape: inherit;
    }
  }
}`;function D(){let r=navigator.userAgent.toLowerCase();return r.includes("safari")&&!r.includes("chrome")&&!r.includes("android")}function W(r){let e=visualViewport?.scale??1,t=visualViewport?.width??window.innerWidth,i=window.innerWidth-r.documentElement.clientWidth,s=e*t+i,n=outerWidth/s,o=Math.round(100*n);return o%5===0?o/100:o===33?1/3:o===67?2/3:o===133?4/3:n}var B=`
#define TWO_PI 6.28318530718
#define PI 3.14159265358979323846
`,z=`
vec2 rotate(vec2 uv, float th) {
  return mat2(cos(th), sin(th), -sin(th), cos(th)) * uv;
}
`;var A=`
  float hash21(vec2 p) {
    p = fract(p * vec2(0.3183099, 0.3678794)) + 0.1;
    p += dot(p, p + 19.19);
    return fract(p.x * p.y);
  }
`;var V={maxColorCount:10},O=`#version 300 es
precision mediump float;

uniform float u_time;

uniform vec4 u_colors[${V.maxColorCount}];
uniform float u_colorsCount;
uniform vec4 u_fingerA;
uniform vec4 u_fingerB;
uniform vec4 u_fingerC;
uniform vec3 u_druck;

uniform float u_distortion;
uniform float u_swirl;
uniform float u_grainMixer;
uniform float u_grainOverlay;

in vec2 v_objectUV;
out vec4 fragColor;

${B}
${z}
${A}

float valueNoise(vec2 st) {
  vec2 i = floor(st);
  vec2 f = fract(st);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  float x1 = mix(a, b, u.x);
  float x2 = mix(c, d, u.x);
  return mix(x1, x2, u.y);
}

float noise(vec2 n, vec2 seedOffset) {
  return valueNoise(n + seedOffset);
}

// GRIMAZO: Farbe wird an der Stelle des Fingers mitgezogen (zw) und beim Tippen gedreht und aufgedrueckt (k)
vec2 greifen(vec2 uv, vec4 f, float k) {
  vec2 d = uv - f.xy;
  float g = exp(-dot(d, d) * 9.);
  float w = 2.4 * k * g, c = cos(w), s = sin(w);
  d = mat2(c, s, -s, c) * d * (1. - .55 * k * g);
  return f.xy + d - f.zw * g;
}

// Unter dem Finger glueht die Farbe leicht auf
float waerme(vec2 uv, vec4 f, float k) {
  vec2 d = uv - f.xy;
  return exp(-dot(d, d) * 13.) * (.55 * max(0., k) + 1.5 * length(f.zw));
}

vec2 getPosition(int i, float t) {
  float a = float(i) * .37;
  float b = .6 + fract(float(i) / 3.) * .9;
  float c = .8 + fract(float(i + 1) / 4.);

  float x = sin(t * b + a);
  float y = cos(t * c + a * 1.5);

  return .5 + .5 * vec2(x, y);
}

void main() {
  vec2 uv = v_objectUV;
  uv += .5;
  vec2 grainUV = uv * 1000.;

  float mixerGrain = 0.;
  if (u_grainMixer > 0.) {
    mixerGrain = .4 * u_grainMixer * (noise(grainUV, vec2(0.)) - .5);
  }

  const float firstFrameOffset = 41.5;
  float t = .5 * (u_time + firstFrameOffset);

  vec2 echt = uv;
  uv = greifen(uv, u_fingerA, u_druck.x);
  uv = greifen(uv, u_fingerB, u_druck.y);
  uv = greifen(uv, u_fingerC, u_druck.z);

  float radius = smoothstep(0., 1., length(uv - .5));
  float center = 1. - radius;
  for (float i = 1.; i <= 2.; i++) {
    uv.x += u_distortion * center / i * sin(t + i * .4 * smoothstep(.0, 1., uv.y)) * cos(.2 * t + i * 2.4 * smoothstep(.0, 1., uv.y));
    uv.y += u_distortion * center / i * cos(t + i * 2. * smoothstep(.0, 1., uv.x));
  }

  vec2 uvRotated = uv;
  uvRotated -= vec2(.5);
  float angle = 3. * u_swirl * radius;
  uvRotated = rotate(uvRotated, -angle);
  uvRotated += vec2(.5);

  vec3 color = vec3(0.);
  float opacity = 0.;
  float totalWeight = 0.;

  for (int i = 0; i < ${V.maxColorCount}; i++) {
    if (i >= int(u_colorsCount)) break;

    vec2 pos = getPosition(i, t) + mixerGrain;
    vec3 colorFraction = u_colors[i].rgb * u_colors[i].a;
    float opacityFraction = u_colors[i].a;

    float dist = length(uvRotated - pos);

    dist = pow(dist, 3.5);
    float weight = 1. / (dist + 1e-3);
    color += colorFraction * weight;
    opacity += opacityFraction * weight;
    totalWeight += weight;
  }

  color /= max(1e-4, totalWeight);
  opacity /= max(1e-4, totalWeight);
  float glut = waerme(echt, u_fingerA, u_druck.x) + waerme(echt, u_fingerB, u_druck.y) + waerme(echt, u_fingerC, u_druck.z);
  color += (vec3(.62, .06, .36) * (1. - color)) * min(.62, glut);

  if (u_grainOverlay > 0.) {
    float grainOverlay = valueNoise(rotate(grainUV, 1.) + vec2(3.));
    grainOverlay = mix(grainOverlay, valueNoise(rotate(grainUV, 2.) + vec2(-1.)), .5);
    grainOverlay = pow(grainOverlay, 1.3);

    float grainOverlayV = grainOverlay * 2. - 1.;
    vec3 grainOverlayColor = vec3(step(0., grainOverlayV));
    float grainOverlayStrength = (u_grainOverlay <= 1. ? u_grainOverlay : sqrt(u_grainOverlay)) * abs(grainOverlayV);
    grainOverlayStrength = pow(grainOverlayStrength, .8);
    color = mix(color, grainOverlayColor, min(1., .35 * grainOverlayStrength));

    opacity += .5 * grainOverlayStrength;
  }
  opacity = clamp(opacity, 0., 1.);

  fragColor = vec4(color, opacity);
}
`;
// ---------- GRIMAZO ----------
const SKALA = 1.15, hex = (h) => [1, 3, 5].map((e) => parseInt(h.slice(e, e + 2), 16) / 255).concat(1), klemm = (v, g) => Math.max(-g, Math.min(g, v));
let bg = null, el = null, ist, soll, puls = 0, tempo = 0.35, tempoSoll = 0.35, raf = 0, vorher = 0, dran = 0, unten = false, sx = 0, sv = 0;
// Drei Stellen, damit ein neuer Tipp die vorige nicht wegreisst. zx/zy = wie weit die Farbe mitgezogen ist, k = Druck, kv = Schwung
const stellen = [0, 1, 2].map(() => ({ x: 0.5, y: 0.5, zx: 0, zy: 0, k: 0, kv: 0 }));
const ort = (x, y) => { const m = Math.max(innerWidth, innerHeight) * SKALA; return [(x - innerWidth / 2) / m + 0.5, (innerHeight / 2 - y) / m + 0.5]; };
function tick(t) {
  const dt = Math.min(0.05, (t - vorher) / 1000 || 0.016), f = (n) => 1 - Math.exp(-dt * n); vorher = t;
  ist = ist.map((c, i) => c.map((v, k) => v + (soll[i][k] - v) * f(2.8))); tempo += (tempoSoll - tempo) * f(3); puls *= Math.exp(-dt * 3);
  stellen.forEach((q, i) => {
    const zug = Math.exp(-dt * 1.7); q.zx *= zug; q.zy *= zug; // fliesst weich zurueck
    const ziel = unten && i === dran ? 0.55 : 0; q.kv += ((ziel - q.k) * 26 - q.kv * 6.2) * dt; q.k += q.kv * dt; // Feder mit ganz leichtem Nachschwingen
  });
  sv += (-sx * 9 - sv * 4.6) * dt; sx += sv * dt; // ganzes Bild, bei einem neuen Bildschirm
  const u = (q) => [q.x, q.y, q.zx, q.zy];
  bg.setSpeed(tempo + puls * 1.9);
  bg.setUniforms({ u_colors: ist.map((c) => [...c.slice(0, 3).map((v) => Math.min(1, v * (1 + puls * 0.22))), 1]), u_swirl: 0.25 + puls * 0.35, u_offsetX: sx, u_fingerA: u(stellen[0]), u_fingerB: u(stellen[1]), u_fingerC: u(stellen[2]), u_druck: stellen.map((q) => q.k) });
  raf = requestAnimationFrame(tick);
}
function neu(x, y, kraft) { let j = 0; stellen.forEach((q, i) => { const w = (z) => Math.abs(z.k) + Math.abs(z.zx) + Math.abs(z.zy); if (w(q) < w(stellen[j])) j = i; }); dran = j; const q = stellen[j]; [q.x, q.y] = ort(x, y); q.zx = q.zy = 0; q.kv += kraft; return q; }
let lx = null, ly = null;
function hin(x, y) {
  if (lx === null) { neu(x, y, 0); lx = x; ly = y; return; }
  const q = stellen[dran], [a, b] = ort(x, y), [c, d] = ort(lx, ly); q.x = a; q.y = b; q.zx = klemm(q.zx + (a - c) * 0.95, 0.34); q.zy = klemm(q.zy + (b - d) * 0.95, 0.34); lx = x; ly = y;
}
const runter = (x, y) => { neu(x, y, 3.4); unten = true; lx = x; ly = y; }, hoch = () => { unten = false; };
const maus = (e) => { if (e.pointerType === 'mouse') hin(e.clientX, e.clientY); }, mausRunter = (e) => { if (e.pointerType === 'mouse') runter(e.clientX, e.clientY); }, mausHoch = (e) => { if (e.pointerType === 'mouse') hoch(); };
// Finger ueber Touch-Ereignisse: Die laufen beim Wischen weiter, Zeiger-Ereignisse brechen dort ab
const an = (e) => runter(e.touches[0].clientX, e.touches[0].clientY), zieht = (e) => hin(e.touches[0].clientX, e.touches[0].clientY), ab = () => { hoch(); lx = null; };
const HORCHER = [['pointermove', maus], ['pointerdown', mausRunter], ['pointerup', mausHoch], ['pointercancel', mausHoch], ['blur', hoch], ['touchstart', an], ['touchmove', zieht], ['touchend', ab], ['touchcancel', ab]];
/** farben: 5 Hexwerte. t: wie schnell es fliesst. akzent: Farbe eines Spielers, mischt sich hinein. */
export function zeigen(farben, t, akzent) {
  soll = farben.map((h, i) => (akzent && i % 2 ? hex(akzent).map((v, k) => (k < 3 ? v * 0.5 : v)) : hex(h))); tempoSoll = t;
  if (bg) return;
  ist = soll; el = document.createElement('div'); el.className = 'grund'; el.setAttribute('aria-hidden', 'true'); document.body.prepend(el);
  if (!document.querySelector('style[data-paper-shader]')) { const s = document.createElementNS('grimazo', 'style'); s.setAttribute('data-paper-shader', ''); document.head.append(s); }
  bg = new m(el, O, { u_colors: ist, u_colorsCount: 5, u_distortion: 0.8, u_swirl: 0.25, u_grainMixer: 0, u_grainOverlay: 0.04, u_fit: 2, u_scale: SKALA, u_rotation: 0, u_offsetX: 0, u_offsetY: 0, u_originX: 0.5, u_originY: 0.5, u_worldWidth: 0, u_worldHeight: 0, u_fingerA: [0.5, 0.5, 0, 0], u_fingerB: [0.5, 0.5, 0, 0], u_fingerC: [0.5, 0.5, 0, 0], u_druck: [0, 0, 0] }, undefined, t, 0, 1, 26e4);
  for (const [n, h] of HORCHER) addEventListener(n, h, { passive: true });
  vorher = performance.now(); raf = requestAnimationFrame(tick);
}
/** Kurz schneller und heller. */
export const stoss = (n) => { puls = Math.min(1, puls + n); };
/** Ein Spielzug ohne eigenen Finger, zum Beispiel eine Stimme von jemand anderem: Die Farbe dreht sich irgendwo auf. */
export const irgendwo = (n = 1) => { if (bg) neu(innerWidth * (0.15 + Math.random() * 0.7), innerHeight * (0.15 + Math.random() * 0.6), 4.2 * n); };
/** Neuer Bildschirm: Das ganze Bild gibt einmal weich nach. */
export const schwung = (n) => { sv += n; };
export function weg() { if (!bg) return; cancelAnimationFrame(raf); for (const [n, h] of HORCHER) removeEventListener(n, h); unten = false; lx = null; bg.dispose(); el.remove(); bg = el = null; }
