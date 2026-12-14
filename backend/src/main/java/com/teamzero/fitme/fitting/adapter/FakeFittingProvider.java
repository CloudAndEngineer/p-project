package com.teamzero.fitme.fitting.adapter;

import com.teamzero.fitme.fitting.port.FittingProvider;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 키 없이 흐름을 확인하는 가짜 제공자. 2초 뒤 SVG 그림을 결과로 준다.
 * 입혀 보기 결과는 사람 이미지 위에 옷 사진을 겹쳐 "자리"만 보여 준다(합성 아님).
 */
public class FakeFittingProvider implements FittingProvider {
    private static final long DELAY_MS = 2000;
    private final Map<String, Pending> jobs = new ConcurrentHashMap<>();

    private record Pending(long startedAt, String resultSvg, boolean fail) {}

    @Override
    public String name() { return "fake"; }

    @Override
    public String submitPersonModel(String prompt) {
        return put(personSvg(prompt), false);
    }

    @Override
    public String submitTryOn(String personImage, String garmentImage, String category) {
        return put(tryOnSvg(personImage, garmentImage, category), false);
    }

    @Override
    public ProviderPoll poll(String providerJobId) {
        Pending p = jobs.get(providerJobId);
        if (p == null) return ProviderPoll.failed("AI_FAILED", "가짜 작업을 찾을 수 없어요");
        if (System.currentTimeMillis() - p.startedAt() < DELAY_MS) return ProviderPoll.running();
        jobs.remove(providerJobId);
        return ProviderPoll.succeeded(dataUri(p.resultSvg()));
    }

    private String put(String svg, boolean fail) {
        String id = "fake-" + UUID.randomUUID();
        jobs.put(id, new Pending(System.currentTimeMillis(), svg, fail));
        return id;
    }

    private static String dataUri(String svg) {
        return "data:image/svg+xml;base64," + Base64.getEncoder().encodeToString(svg.getBytes(StandardCharsets.UTF_8));
    }

    private static String esc(String s) {
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;");
    }

    private static String personSvg(String prompt) {
        String shortPrompt = prompt.length() > 90 ? prompt.substring(0, 90) + "…" : prompt;
        return """
            <svg xmlns="http://www.w3.org/2000/svg" width="512" height="768" viewBox="0 0 512 768">
              <rect width="512" height="768" fill="#EEF0EA"/>
              <circle cx="256" cy="140" r="56" fill="#C9B8A6"/>
              <path d="M170 220 Q256 190 342 220 L372 470 L326 470 L318 740 L270 740 L256 500 L242 740 L194 740 L186 470 L140 470 Z" fill="#B8A48F"/>
              <text x="256" y="40" text-anchor="middle" font-family="sans-serif" font-size="22" fill="#424E35">가짜 사람 모델</text>
              <foreignObject x="24" y="600" width="464" height="150">
                <div xmlns="http://www.w3.org/1999/xhtml" style="font:13px sans-serif;color:#424E35;background:#ffffffcc;padding:8px;border-radius:8px">%s</div>
              </foreignObject>
            </svg>
            """.formatted(esc(shortPrompt));
    }

    private static String tryOnSvg(String personImage, String garmentImage, String category) {
        int y = switch (category) { case "BOTTOM" -> 420; case "ONEPIECE" -> 240; default -> 230; };
        int h = switch (category) { case "ONEPIECE" -> 380; default -> 230; };
        return """
            <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="512" height="768" viewBox="0 0 512 768">
              <image href="%s" x="0" y="0" width="512" height="768" preserveAspectRatio="xMidYMid slice"/>
              <image href="%s" x="146" y="%d" width="220" height="%d" opacity="0.85" preserveAspectRatio="xMidYMid meet"/>
              <rect x="0" y="0" width="512" height="44" fill="#424E35cc"/>
              <text x="256" y="29" text-anchor="middle" font-family="sans-serif" font-size="18" fill="#fff">가짜 결과: 키를 넣으면 FASHN이 실제로 입혀요</text>
            </svg>
            """.formatted(esc(personImage), esc(garmentImage), y, h);
    }
}
