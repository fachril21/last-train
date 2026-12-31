import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { garisTepi, toon } from '../dev/seni/toon.ts';
import { BAWAAN, GARIS, TEBAL_MAKS, pengaliBayangan, tebalGaris } from '../dev/seni/shader/aturan.ts';

const FOV = 43, tebal = (jarak: number) => tebalGaris(jarak, GARIS.tebal, GARIS.jauh, FOV);

describe('tebalGaris', () => {
  it('tetap di jarak main', () => { expect(tebal(2)).toBeCloseTo(GARIS.tebal); expect(tebal(6)).toBeCloseTo(GARIS.tebal); });
  it('hanya menipis saat menjauh dan hilang di batas', () => {
    const t = Array.from({ length: 50 }, (_, i) => tebal(i + 1));
    t.slice(1).forEach((x, i) => expect(x).toBeLessThanOrEqual(t[i]! + 1e-9));
    expect(tebal(GARIS.jauh)).toBe(0); expect(tebal(500)).toBe(0);
  });
  it('tidak pernah lebih gemuk dari batas meter', () => {
    const jarak = 14, meterPerPiksel = (2 * jarak * Math.tan((FOV * Math.PI) / 360)) / 1080;
    expect(tebalGaris(jarak, 20, 400, FOV) * meterPerPiksel).toBeCloseTo(TEBAL_MAKS);
  });
});

describe('pengaliBayangan', () => {
  it('putih tidak meneduhkan dan hitam tidak menjadi hitam', () => {
    expect(pengaliBayangan('#fff').r).toBeCloseTo(1); expect(pengaliBayangan('#000').r).toBeGreaterThan(0.15);
  });
  it('tint tokoh tetap condong ungu, bawaan condong dingin', () => {
    const t = pengaliBayangan('#4A1F3D'), b = pengaliBayangan(BAWAAN.bayangan);
    expect(t.r).toBeGreaterThan(t.g); expect(t.b).toBeGreaterThan(t.g); expect(b.b).toBeGreaterThan(b.r);
  });
});

describe('toon', () => {
  const susun = (m: THREE.Material) => {
    const s = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
    m.onBeforeCompile(s as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer); return s;
  };
  it('mengganti seluruh cahaya Lambert (gagal bila three mengubah potongannya)', () => {
    const f = susun(toon()).fragmentShader;
    expect(f).not.toMatch(/#include <lights_(lambert|fragment)/); expect(f.match(/vec3 outgoingLight/g)).toHaveLength(1);
    expect(f.indexOf('float potong(')).toBeGreaterThan(f.indexOf('#include <shadowmap_pars_fragment>'));
  });
  it('berbagi program tapi tidak berbagi nilai', () => {
    const a = toon({ ambang: 0.3 }), b = toon();
    expect(a.customProgramCacheKey()).toBe(b.customProgramCacheKey());
    expect(a.userData.uniform.uAmbang.value).toBe(0.3); expect(b.userData.uniform.uAmbang.value).toBe(BAWAAN.ambang);
    expect(toon({ tingkat: 3 }).defines).toEqual({ TINGKAT: 3 });
  });
});

it('garisTepi punya nilai pengganti untuk atribut yang tidak ada', () => {
  expect((garisTepi() as THREE.ShaderMaterial).defaultAttributeValues).toMatchObject({ _halus: [0, 0, 0], _garis: [1] });
});
