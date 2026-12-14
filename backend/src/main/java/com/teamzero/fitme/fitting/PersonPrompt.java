package com.teamzero.fitme.fitting;

import java.util.Map;

/**
 * 아바타 값 → 사람 모델 설명문(영어). 얼굴 · 신원 정보는 넣지 않고 몸 · 피부 · 머리만 쓴다.
 * 입혀 보기 입력으로 쓰기 좋게 "전신, 정면, 무지 배경, 몸에 붙는 단색 기본 옷"으로 고정한다.
 */
final class PersonPrompt {
    private PersonPrompt() {}

    private static final Map<String, String> GENDER = Map.of(
        "FEMALE", "Korean woman in her twenties",
        "MALE", "Korean man in his twenties",
        "NONE", "Korean person in their twenties with an androgynous look");
    private static final Map<String, String> BUILD = Map.of(
        "SLIM", "slim build",
        "REGULAR", "average build",
        "VOLUME", "curvy, slightly plus-size build",
        "MUSCULAR", "athletic, muscular build");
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

    static String build(PersonModelRequest r) {
        String gender = GENDER.getOrDefault(r.gender(), GENDER.get("NONE"));
        String hairLength = r.hairLength() == null
            ? switch (r.gender()) { case "FEMALE" -> HAIR_LENGTH.get("SHOULDER"); case "MALE" -> HAIR_LENGTH.get("ABOVE_EAR"); default -> HAIR_LENGTH.get("CHIN"); }
            : HAIR_LENGTH.getOrDefault(r.hairLength(), HAIR_LENGTH.get("CHIN"));
        return String.join(", ",
            "Full body shot from head to toe, realistic photo of a " + gender,
            r.heightCm() + " cm tall",
            BUILD.getOrDefault(r.buildLevel(), BUILD.get("REGULAR")),
            SKIN.getOrDefault(r.skinTone(), SKIN.get("SHADE_21")),
            HAIR_COLOR.getOrDefault(r.hairColor(), "black") + " " + hairLength,
            "standing straight facing the camera, arms relaxed at the sides",
            "wearing a plain fitted white t-shirt and plain fitted light gray shorts, white sneakers",
            "plain light gray studio background, soft even lighting, natural expression");
    }
}
