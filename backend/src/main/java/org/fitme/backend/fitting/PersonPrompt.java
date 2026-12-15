package org.fitme.backend.fitting;

import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * 아바타 값 → 사람 모델 설명문(영어). 얼굴 · 신원 정보는 넣지 않고 몸 · 피부 · 머리 · 안경만 쓴다.
 * 입혀 보기 입력으로 쓰기 좋게 "전신, 정면, 무지 배경, 몸에 붙는 단색 기본 옷"으로 고정한다.
 * 코드 값은 아바타(avatar 표 · 프론트 features/avatar/model/options.js)와 같다.
 */
final class PersonPrompt {
    private PersonPrompt() {}

    record Values(String gender, int heightCm, String buildLevel, String skinTone, String hairLength, String hairColor,
                  String boneType, String bangs, String glasses) {}

    private static final Map<String, String> GENDER = Map.of(
            "FEMALE", "Korean woman in her twenties",
            "MALE", "Korean man in his twenties",
            "NONE", "Korean person in their twenties with an androgynous look");
    private static final Map<String, String> BUILD = Map.of(
            "SLIM", "slim build", "REGULAR", "average build",
            "VOLUME", "curvy, slightly plus-size build", "MUSCULAR", "athletic, muscular build");
    private static final Map<String, String> SKIN = Map.of(
            "SHADE_13", "very fair skin", "SHADE_15", "very fair skin", "SHADE_17", "fair skin",
            "SHADE_19", "light skin", "SHADE_21", "light skin with warm undertone",
            "SHADE_23", "light-medium skin", "SHADE_25", "medium tan skin");
    private static final Map<String, String> HAIR_LENGTH = Map.of(
            "ABOVE_EAR", "short hair above the ears", "BELOW_EAR", "short hair below the ears",
            "CHIN", "chin-length bob", "SHOULDER", "shoulder-length hair", "CHEST", "long hair down to the chest");
    private static final Map<String, String> HAIR_COLOR = Map.ofEntries(
            Map.entry("BLACK", "black"), Map.entry("DARK_BROWN", "dark brown"), Map.entry("CHOCO", "chocolate brown"),
            Map.entry("MOCHA", "mocha brown"), Map.entry("ASH_BROWN", "ash brown"), Map.entry("MILKTEA", "milk-tea beige"),
            Map.entry("WINE", "wine red"), Map.entry("RED_BROWN", "reddish brown"), Map.entry("PINK_BROWN", "pinkish brown"),
            Map.entry("BLUE_BLACK", "blue-black"), Map.entry("ASH_BEIGE", "ash beige"), Map.entry("ORANGE_BROWN", "orange brown"),
            Map.entry("BLONDE", "blonde"), Map.entry("LAVENDER", "lavender"), Map.entry("SILVER", "silver"));
    private static final Map<String, String> BONE = Map.of(
            "STRAIGHT", "upper-body-centered frame with a straight torso line",
            "WAVE", "lower-body-centered frame with a defined waist and fuller hips",
            "NATURAL", "broad shoulders and a sturdy, angular frame");
    private static final Map<String, String> BANGS = Map.of(
            "FULL", "with full bangs", "CURTAIN", "with curtain bangs parted in the middle", "SEE_THROUGH", "with wispy see-through bangs");
    private static final Map<String, String> GLASSES = Map.of(
            "ROUND", "wearing round glasses", "SQUARE", "wearing square glasses",
            "HORN", "wearing horn-rimmed glasses", "RIMLESS", "wearing rimless glasses");

    private static String pick(Map<String, String> m, String key, String fallback) {
        return key == null ? fallback : m.getOrDefault(key, fallback);
    }

    static String build(Values v) {
        String gender = pick(GENDER, v.gender(), GENDER.get("NONE"));
        String defaultLength = switch (v.gender() == null ? "NONE" : v.gender()) {
            case "FEMALE" -> "SHOULDER";
            case "MALE" -> "ABOVE_EAR";
            default -> "CHIN";
        };
        String hair = pick(HAIR_COLOR, v.hairColor(), "black") + " " + pick(HAIR_LENGTH, v.hairLength(), HAIR_LENGTH.get(defaultLength))
                + (v.bangs() != null && BANGS.containsKey(v.bangs()) ? " " + BANGS.get(v.bangs()) : "");
        return Stream.of(
                        "Full body shot from head to toe, realistic photo of a " + gender,
                        "approximately " + v.heightCm() + " cm tall; use height as a scale hint, not an exact measurement",
                        pick(BUILD, v.buildLevel(), BUILD.get("REGULAR")),
                        pick(SKIN, v.skinTone(), SKIN.get("SHADE_21")),
                        hair,
                        pick(BONE, v.boneType(), ""),
                        pick(GLASSES, v.glasses(), ""),
                        "standing straight facing the camera, arms relaxed at the sides",
                        "wearing a plain fitted white t-shirt and plain fitted light gray shorts, white sneakers",
                        "plain light gray studio background with no studio equipment, soft even lighting, natural expression")
                .filter(s -> !s.isEmpty())
                .collect(Collectors.joining(", "));
    }
}
