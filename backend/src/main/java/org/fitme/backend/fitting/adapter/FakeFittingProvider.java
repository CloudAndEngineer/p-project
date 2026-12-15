package org.fitme.backend.fitting.adapter;

import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import javax.imageio.ImageIO;
import org.fitme.backend.fitting.port.FittingProvider;

/**
 * 키 없이 흐름을 확인하는 가짜 제공자. delayMs 뒤 PNG를 결과로 준다(크레딧 0).
 * 입혀 보기는 사람 이미지 위에 옷 사진을 겹쳐 "자리"만 보여 준다(합성 아님).
 */
public class FakeFittingProvider implements FittingProvider {

    private static final int W = 512, H = 768;
    private final long delayMs;
    private final Map<String, Pending> jobs = new ConcurrentHashMap<>();

    private record Pending(long startedAt, String resultDataUri) {}

    public FakeFittingProvider(long delayMs) {
        this.delayMs = delayMs;
    }

    @Override
    public String name() { return "fake"; }

    @Override
    public String submitPersonModel(PersonSpec spec) {
        BufferedImage img = canvas();
        Graphics2D g = img.createGraphics();
        g.setColor(new Color(0xB8A48F));
        g.fillOval(200, 90, 112, 112);
        g.fillRoundRect(170, 220, 172, 260, 40, 40);
        g.fillRect(190, 470, 56, 270);
        g.fillRect(266, 470, 56, 270);
        String refs = spec.imageReference() != null && spec.faceReference() != null ? "얼굴·전신 참고" : spec.imageReference() != null ? "전신 참고" : spec.faceReference() != null ? "얼굴 참고" : "값 참고";
        label(g, "가짜 모델(" + refs + ") · fast 1k");
        g.dispose();
        return put(img);
    }

    @Override
    public String submitTryOn(TryOnSpec spec) {
        BufferedImage img = canvas();
        Graphics2D g = img.createGraphics();
        BufferedImage person = decode(spec.personImage());
        if (person != null) g.drawImage(person, 0, 0, W, H, null);
        BufferedImage garment = decode(spec.garmentImage());
        int y = switch (spec.category()) { case "BOTTOM" -> 420; case "SHOES" -> 620; default -> 230; };
        if (garment != null) g.drawImage(garment, 146, y, 220, 230, null);
        g.setStroke(new BasicStroke(3));
        g.setColor(new Color(0x424E35));
        g.drawRect(146, y, 220, 230);
        label(g, "가짜 결과 · " + spec.engine());
        g.dispose();
        return put(img);
    }

    @Override
    public ProviderPoll poll(String providerJobId) {
        Pending p = jobs.get(providerJobId);
        if (p == null) return ProviderPoll.failed("AI_FAILED", "가짜 작업을 찾을 수 없어요");
        if (System.currentTimeMillis() - p.startedAt() < delayMs) return ProviderPoll.running();
        jobs.remove(providerJobId);
        return ProviderPoll.succeeded(p.resultDataUri());
    }

    @Override
    public byte[] download(String imageUrl) {
        int comma = imageUrl == null ? -1 : imageUrl.indexOf(',');
        return comma < 0 ? null : Base64.getDecoder().decode(imageUrl.substring(comma + 1));
    }

    private static BufferedImage canvas() {
        BufferedImage img = new BufferedImage(W, H, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = img.createGraphics();
        g.setColor(new Color(0xEEF0EA));
        g.fillRect(0, 0, W, H);
        g.dispose();
        return img;
    }

    private static void label(Graphics2D g, String text) {
        g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
        g.setColor(new Color(0x424E35));
        g.fillRect(0, 0, W, 44);
        g.setColor(Color.WHITE);
        g.setFont(new Font(Font.SANS_SERIF, Font.PLAIN, 18));
        g.drawString(text, 16, 29);
    }

    private static BufferedImage decode(String dataUri) {
        int comma = dataUri == null ? -1 : dataUri.indexOf(',');
        if (comma < 0 || !dataUri.startsWith("data:")) return null;
        try {
            return ImageIO.read(new ByteArrayInputStream(Base64.getDecoder().decode(dataUri.substring(comma + 1))));
        } catch (IOException | IllegalArgumentException e) {
            return null;
        }
    }

    private String put(BufferedImage img) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try {
            ImageIO.write(img, "png", out);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        String id = "fake-" + UUID.randomUUID();
        jobs.put(id, new Pending(System.currentTimeMillis(), "data:image/png;base64," + Base64.getEncoder().encodeToString(out.toByteArray())));
        return id;
    }
}
