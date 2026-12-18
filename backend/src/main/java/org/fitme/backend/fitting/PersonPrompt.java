package org.fitme.backend.fitting;

import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * 아바타 값 → 사람 모델 설명문(영어). 사진이 보여 주는 부분은 넣지 않는다(PRD 5-1):
 * 얼굴 사진이 있으면 피부톤 · 머리카락 · 안경을 빼고 사용자가 직접 고친 값만, 전신 사진이 있으면 체격 · 체형을 뺀다.
 * 사진이 없을 때만 빈 얼굴 값과 체격을 기본값으로 채운다. 키는 쓰지 않는다.
 * 입혀 보기 입력으로 쓰기 좋게 "전신, 정면, 무지 배경, 몸에 붙는 단색 기본 옷"으로 고정한다.
 * 코드 값은 아바타(avatar 표 · 프론트 features/avatar/model/options.js)와 같다.
 */
final class PersonPrompt {
    private PersonPrompt() {}

    record Values(String gender, String buildLevel, String skinTone, String hairLength, String hairColor,
                  String boneType, String bangs, String glasses) {}

    private static final Map<String, String> GENDER = Map.of(
            "FEMALE", "Korean woman in her twenties",
            "MALE", "Korean man in his twenties");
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

    static String build(Values v, boolean facePhoto, boolean bodyPhoto) {
        return Stream.of(
                        "Full body shot from head to toe, realistic photo of a " + GENDER.get(v.gender()),
                        bodyPhoto ? "" : pick(BUILD, v.buildLevel(), BUILD.get("REGULAR")),
                        facePhoto ? "" : pick(SKIN, v.skinTone(), SKIN.get("SHADE_21")),
                        facePhoto ? fixedHair(v) : hair(v),
                        bodyPhoto ? "" : pick(BONE, v.boneType(), ""),
                        // 얼굴 사진에는 안경이 있을 수 있어, 직접 "안 씀"을 고르면 그대로 적는다
                        facePhoto && "NONE".equals(v.glasses()) ? "not wearing glasses" : pick(GLASSES, v.glasses(), ""),
                        "standing straight facing the camera, arms relaxed at the sides",
                        "wearing a plain fitted white t-shirt and plain fitted light gray shorts, white sneakers",
                        "plain light gray studio background with no studio equipment, soft even lighting, natural expression")
                .filter(s -> !s.isEmpty())
                .collect(Collectors.joining(", "));
    }

    private static String hair(Values v) {
        String defaultLength = "MALE".equals(v.gender()) ? "ABOVE_EAR" : "SHOULDER";
        String bangs = pick(BANGS, v.bangs(), "");
        return pick(HAIR_COLOR, v.hairColor(), "black") + " " + pick(HAIR_LENGTH, v.hairLength(), HAIR_LENGTH.get(defaultLength))
                + (bangs.isEmpty() ? "" : " " + bangs);
    }

    /** 얼굴 사진이 있을 때: 직접 고친 머리카락 값만 */
    private static String fixedHair(Values v) {
        String color = pick(HAIR_COLOR, v.hairColor(), "");
        String length = pick(HAIR_LENGTH, v.hairLength(), "");
        String bangs = "NONE".equals(v.bangs()) ? "with no bangs, forehead visible" : pick(BANGS, v.bangs(), "");
        if (color.isEmpty() && length.isEmpty() && bangs.isEmpty()) return "";
        return Stream.of(color, length.isEmpty() ? "hair" : length, bangs).filter(s -> !s.isEmpty()).collect(Collectors.joining(" "));
    }
}
