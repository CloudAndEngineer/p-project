package com.teamzero.fitme.fitting.port;

/**
 * 외부 가상 피팅 서비스의 포트(설계 원칙 "외부 서비스는 바꾸기 쉽게").
 * 제출은 바로 돌아오고, 결과는 poll로 받는다(작업 표 + 폴링).
 */
public interface FittingProvider {

    /** 화면 · 응답에 보일 이름: fake, fashn */
    String name();

    /** 글 설명으로 사람 모델 이미지를 만든다. 제공자 쪽 작업 ID를 돌려준다. */
    String submitPersonModel(String prompt);

    /**
     * 사람 이미지에 옷 이미지를 입힌다.
     * @param personImage data URI 또는 https 주소
     * @param garmentImage data URI 또는 https 주소
     * @param category TOP · BOTTOM · ONEPIECE · AUTO
     */
    String submitTryOn(String personImage, String garmentImage, String category);

    ProviderPoll poll(String providerJobId);

    enum State { RUNNING, SUCCEEDED, FAILED }

    /** imageUrl: 결과 이미지(https 주소 또는 data URI). errorCode: IMAGE_UNREADABLE · AI_REJECTED · AI_FAILED */
    record ProviderPoll(State state, String imageUrl, String errorCode, String errorMessage) {
        public static ProviderPoll running() { return new ProviderPoll(State.RUNNING, null, null, null); }
        public static ProviderPoll succeeded(String imageUrl) { return new ProviderPoll(State.SUCCEEDED, imageUrl, null, null); }
        public static ProviderPoll failed(String code, String message) { return new ProviderPoll(State.FAILED, null, code, message); }
    }
}
