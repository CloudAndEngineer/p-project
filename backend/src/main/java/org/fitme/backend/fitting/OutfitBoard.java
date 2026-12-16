package org.fitme.backend.fitting;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.MemoryCacheImageOutputStream;

/**
 * 코디 한 벌을 한 장의 "바닥에 펼친 사진(flat-lay)"으로 모은다.
 * FASHN Max 문서는 코디 전체를 입힐 때 "옷마다 한 번씩 부르지 말고 코디 전체가 보이는 product_image 한 장을 보내라"고 권한다.
 * 한 번에 입혀서 옷끼리 겹치는 자리(아우터 안의 상의, 하의 허리)가 자연스럽고, 얼굴이 여러 번 다시 그려지지 않는다.
 *
 * 배치(세로 3:4, 흰 배경): 위 줄 = 아우터 | 상의(원피스), 아래 줄 = 하의 | 신발(작게).
 * 잘라 낸 옷 PNG의 투명한 곳은 흰색으로 채운다(투명 배경 처리는 FASHN 문서에 없다).
 */
final class OutfitBoard {

    static final int W = 1024;
    static final int H = 1365;
    private static final int PAD = 40;

    private OutfitBoard() {}

    /** @param items 슬롯(TOP · BOTTOM · ONEPIECE · OUTER · SHOES) → 이미지 바이트. 읽지 못한 이미지는 건너뛴다 */
    static String compose(Map<String, byte[]> items) {
        BufferedImage board = new BufferedImage(W, H, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = board.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
        g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
        g.setColor(Color.WHITE);
        g.fillRect(0, 0, W, H);

        BufferedImage outer = read(items.get("OUTER"));
        BufferedImage top = read(items.get("ONEPIECE") != null ? items.get("ONEPIECE") : items.get("TOP"));
        BufferedImage bottom = items.get("ONEPIECE") != null ? null : read(items.get("BOTTOM"));
        BufferedImage shoes = read(items.get("SHOES"));

        // 원피스면 위 줄을 길게(아래 줄은 신발만)
        boolean onePiece = items.get("ONEPIECE") != null && top != null;
        int split = onePiece ? (int) (H * 0.72) : (int) (H * 0.5);
        row(g, 0, split, outer, top, 0.5);
        row(g, split, H - split, bottom, shoes, 0.68);
        g.dispose();
        return jpegDataUri(board);
    }

    /** 한 줄에 왼쪽 · 오른쪽 칸. 하나만 있으면 줄 전체를 쓴다. leftShare = 왼쪽 칸 폭 비율 */
    private static void row(Graphics2D g, int y, int h, BufferedImage left, BufferedImage right, double leftShare) {
        List<BufferedImage> present = new ArrayList<>();
        if (left != null) present.add(left);
        if (right != null) present.add(right);
        if (present.isEmpty()) return;
        if (present.size() == 1) {
            fit(g, present.getFirst(), 0, y, W, h);
            return;
        }
        int lw = (int) (W * leftShare);
        fit(g, left, 0, y, lw, h);
        fit(g, right, lw, y, W - lw, h);
    }

    /** 칸 안에 비율을 지켜 가운데 맞춘다. 투명한 곳은 흰 배경이 그대로 보인다 */
    private static void fit(Graphics2D g, BufferedImage img, int x, int y, int w, int h) {
        int bw = w - PAD * 2;
        int bh = h - PAD * 2;
        if (bw <= 0 || bh <= 0) return;
        double s = Math.min((double) bw / img.getWidth(), (double) bh / img.getHeight());
        int dw = (int) Math.round(img.getWidth() * s);
        int dh = (int) Math.round(img.getHeight() * s);
        g.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh, null);
    }

    private static BufferedImage read(byte[] bytes) {
        if (bytes == null) return null;
        try {
            return ImageIO.read(new ByteArrayInputStream(bytes));
        } catch (IOException e) {
            return null;
        }
    }

    private static String jpegDataUri(BufferedImage img) {
        ImageWriter writer = ImageIO.getImageWritersByFormatName("jpeg").next();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (MemoryCacheImageOutputStream stream = new MemoryCacheImageOutputStream(out)) {
            writer.setOutput(stream);
            ImageWriteParam param = writer.getDefaultWriteParam();
            param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            param.setCompressionQuality(0.92f);
            writer.write(null, new IIOImage(img, null, null), param);
        } catch (IOException e) {
            throw new IllegalStateException("코디 사진을 만들지 못했어요", e);
        } finally {
            writer.dispose();
        }
        return "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(out.toByteArray());
    }
}
