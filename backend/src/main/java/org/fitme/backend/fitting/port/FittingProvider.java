package org.fitme.backend.fitting.port;

/**
 * 외부 가상 피팅 서비스의 포트. 제출은 바로 돌아오고, 결과는 poll로 받는다(작업 표 + 폴링).
 * 제공자를 바꿀 때(FASHN → 다른 회사 · 자체 모델) 어댑터만 바꾼다.
 */
public interface FittingProvider {

    /** 저장 · 응답에 남길 이름: fake, fashn */
    String name();

    /** 설명문(+ 동의한 얼굴·전신 참조 사진)으로 사람 모델 이미지를 만든다. */
    String submitPersonModel(PersonSpec spec);

    /** 사람 이미지에 옷 이미지를 입힌다. 제공자 쪽 작업 ID를 돌려준다. */
    String submitTryOn(TryOnSpec spec);

    ProviderPoll poll(String providerJobId);

    /** 결과 이미지를 받아 온다(https 주소 또는 data URI). 실패하면 null */
    byte[] download(String imageUrl);

    /** 남은 크레딧(제공자 응답 그대로). 모르면 null. 운영자 확인용 */
    default Object credits() { return null; }

    /**
     * 사람 모델은 fast 1k만 쓴다(quality 2k는 4배 비싸고 생김새가 같았다, virtual-fitting.md 2 · 3장).
     * @param imageReference 전신 참조 사진 data URI. 없으면 null
     * @param faceReference 얼굴 참조 사진 data URI. 없으면 null
     */
    record PersonSpec(String prompt, String imageReference, String faceReference) {}

    /**
     * @param engine V16(tryon-v1.6: 상의 · 하의 · 원피스) · MAX(tryon-max: 신발 · 아우터, [더 정확하게]). FittingService.engineFor가 고른다
     * @param personImage · garmentImage data URI 또는 https 주소
     * @param category TOP · BOTTOM · ONEPIECE · OUTER · SHOES (V16은 TOP · BOTTOM · ONEPIECE만 받는다)
     * @param quality FAST · BALANCED · QUALITY
     * @param prompt MAX만: "재킷만, 앞을 열고" 같은 입는 방법. 없으면 null
     */
    record TryOnSpec(String engine, String personImage, String garmentImage, String category, String quality, String prompt) {}

    enum State { RUNNING, SUCCEEDED, FAILED }

    /** errorCode: IMAGE_UNREADABLE · AI_REJECTED · AI_FAILED */
    record ProviderPoll(State state, String imageUrl, String errorCode, String errorMessage) {
        public static ProviderPoll running() { return new ProviderPoll(State.RUNNING, null, null, null); }
        public static ProviderPoll succeeded(String imageUrl) { return new ProviderPoll(State.SUCCEEDED, imageUrl, null, null); }
        public static ProviderPoll failed(String code, String message) { return new ProviderPoll(State.FAILED, null, code, message); }
    }

    /** 제출 자체가 거절됨(키 오류 401 · 403, 크레딧 부족 402, 요청 수 초과 429, 입력 오류 400 등) */
    class ProviderRejected extends RuntimeException {
        public final int status;

        public ProviderRejected(int status, String message) {
            super(message);
            this.status = status;
        }
    }
}
