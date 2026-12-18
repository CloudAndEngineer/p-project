package org.fitme.backend.wardrobe;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Base64;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.fitme.backend.config.FitmeProperties;
import org.springframework.stereotype.Component;

/**
 * 잘라 낸 옷 사진 · 구매 후보 사진 · 내 모델 · 입혀 본 사진 저장소. EC2 로컬 디스크다(S3는 쓰지 않기로 함).
 * 받은 그대로 저장한다. 메타데이터는 브라우저가 캔버스로 다시 그릴 때 빠진다(N-07). 원본 사진은 받지 않는다.
 */
@Component
public class ImageStore {

    /** 잘라 낸 PNG 크기 상한(제안값 2MB) */
    public static final int MAX_CROP_BYTES = 2 * 1024 * 1024;
    /** 구매 후보 상품 사진(브라우저가 긴 변 480px로 줄여 보냄) */
    public static final int MAX_CANDIDATE_BYTES = 1_200_000;
    private static final Pattern DATA_URL = Pattern.compile("^data:image/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$");

    public record Decoded(String ext, byte[] bytes) {}

    private final Path root;

    public ImageStore(FitmeProperties props) {
        this.root = Path.of(props.storageDir()).toAbsolutePath().normalize();
    }

    /** data URL → 바이트. 형식이 다르면 null */
    public static Decoded decode(String dataUrl) {
        if (dataUrl == null) return null;
        Matcher m = DATA_URL.matcher(dataUrl);
        if (!m.matches()) return null;
        try {
            byte[] bytes = Base64.getDecoder().decode(m.group(2));
            String ext = m.group(1).equals("jpg") ? "jpeg" : m.group(1);
            return new Decoded(ext, bytes);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    /** 잘라 낸 옷 사진: PNG만, 2MB 이하 */
    public static boolean isCropImage(String dataUrl) {
        Decoded d = decode(dataUrl);
        return d != null && d.ext().equals("png") && d.bytes().length <= MAX_CROP_BYTES && isPng(d.bytes());
    }

    private static boolean isPng(byte[] b) {
        return b.length > 8 && (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G';
    }

    public String save(UUID userId, Decoded image) {
        String key = userId + "/" + UUID.randomUUID() + "." + image.ext();
        Path file = resolve(key);
        try {
            Files.createDirectories(file.getParent());
            Files.write(file, image.bytes());
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return key;
    }

    public byte[] read(String key) {
        try {
            Path file = resolve(key);
            return Files.exists(file) ? Files.readAllBytes(file) : null;
        } catch (IOException e) {
            return null;
        }
    }

    public void deleteQuietly(String key) {
        try {
            Files.deleteIfExists(resolve(key));
        } catch (IOException | IllegalArgumentException ignored) {
            // 지우지 못한 파일은 정리 작업에서 다시 지운다
        }
    }

    private Path resolve(String key) {
        Path p = root.resolve(key).normalize();
        if (!p.startsWith(root)) throw new IllegalArgumentException("잘못된 경로");
        return p;
    }

    public static String url(String key) {
        return key == null ? null : "/api/images/" + key;
    }
}
