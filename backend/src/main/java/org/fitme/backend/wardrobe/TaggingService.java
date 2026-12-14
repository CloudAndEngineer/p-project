package org.fitme.backend.wardrobe;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

/**
 * 구매 후보 사진의 자동 태깅(F-11). 옷 분류 모델이 아직 없어서(D-09) 가짜 API와 같은 근사를 서버에서 한다:
 * 색은 배경을 뺀 픽셀 평균 → 60칸 중 가장 가까운 칸, 종류는 옷 영역의 비율로 짐작해 늘 "확인 필요"(AI_CHECK).
 * 사용자는 확인 화면에서 고친다. 모델을 붙일 때 analyze()만 바꾼다.
 */
@Service
public class TaggingService {

    private static final Logger log = LoggerFactory.getLogger(TaggingService.class);

    private final JdbcClient jdbc;
    private final GarmentStore store;
    private final ImageStore images;

    public TaggingService(JdbcClient jdbc, GarmentStore store, ImageStore images) {
        this.jdbc = jdbc;
        this.store = store;
        this.images = images;
    }

    public UUID createJob(UUID userId, long garmentId) {
        UUID id = UUID.randomUUID();
        jdbc.sql("INSERT INTO ai_job (job_id, user_id, garment_id, status) VALUES (?, ?, ?, 'QUEUED')")
                .params(id, userId, garmentId).update();
        return id;
    }

    public void requeue(UUID jobId) {
        jdbc.sql("UPDATE ai_job SET status = 'QUEUED', error_code = NULL, updated_at = now() WHERE job_id = ?").param(jobId).update();
    }

    @Async
    public void run(UUID jobId) {
        var job = jdbc.sql("SELECT garment_id FROM ai_job WHERE job_id = ?").param(jobId).query(Long.class).optional();
        if (job.isEmpty()) return;
        long garmentId = job.get();
        setStatus(jobId, "RUNNING", null);
        try {
            String key = jdbc.sql("SELECT image_key FROM garment WHERE garment_id = ?").param(garmentId).query(String.class).single();
            byte[] bytes = images.read(key);
            BufferedImage img = bytes == null ? null : ImageIO.read(new ByteArrayInputStream(bytes));
            if (img == null) throw new IllegalStateException("사진을 읽지 못했어요(형식: " + key + ")");
            store.update(garmentId, analyze(img));
            setStatus(jobId, "SUCCEEDED", null);
        } catch (RuntimeException | java.io.IOException e) {
            log.info("태깅 실패 job={} ({})", jobId, e.getMessage());
            setStatus(jobId, "FAILED", "TAGGING_FAILED");
        }
    }

    private void setStatus(UUID jobId, String status, String error) {
        jdbc.sql("UPDATE ai_job SET status = ?, error_code = ?, updated_at = now() WHERE job_id = ?").params(status, error, jobId).update();
    }

    static Map<String, Object> analyze(BufferedImage img) {
        int w = img.getWidth(), h = img.getHeight();
        int bg = img.getRGB(0, 0);
        int step = Math.max(1, Math.min(w, h) / 120);
        long r = 0, g = 0, b = 0, n = 0, total = 0;
        int minX = w, minY = h, maxX = -1, maxY = -1;
        for (int y = 0; y < h; y += step) {
            for (int x = 0; x < w; x += step) {
                int p = img.getRGB(x, y);
                total++;
                int a = (p >>> 24) & 0xFF;
                if (a < 128 || near(p, bg) || near(p, 0xFFFFFFFF)) continue;
                r += (p >> 16) & 0xFF;
                g += (p >> 8) & 0xFF;
                b += p & 0xFF;
                n++;
                minX = Math.min(minX, x);
                maxX = Math.max(maxX, x);
                minY = Math.min(minY, y);
                maxY = Math.max(maxY, y);
            }
        }
        String hex = n == 0 ? "#9A9A98" : String.format("#%02X%02X%02X", r / n, g / n, b / n);
        double share = total == 0 ? 0 : (double) n / total;
        double ratio = n == 0 ? 1 : (double) (maxY - minY + 1) / Math.max(1, maxX - minX + 1);
        Catalog.Cell cell = Catalog.nearestCell(hex);
        String type = ratio < 0.75 ? "SNEAKERS" : ratio > 1.3 ? ("DENIM".equals(cell.base()) ? "DENIM" : "SLACKS") : "SHIRT";
        Catalog.Type t = Catalog.type(type);
        Map<String, Object> cols = new LinkedHashMap<>();
        cols.put("slot", t.slot());
        cols.put("type", type);
        cols.put("color_base", cell.base());
        cols.put("color_step", cell.step());
        cols.put("color_hex", cell.hex());
        cols.put("color_source", "photo");
        cols.put("seasons", t.seasons());
        cols.put("formality", t.formality());
        cols.put("tag_status", "DONE");
        Map<String, Object> vs = new LinkedHashMap<>();
        vs.put("type", "AI_CHECK");
        vs.put("color", share > 0.08 ? "AI" : "AI_CHECK");
        vs.put("seasons", "AI");
        vs.put("formality", "AI");
        cols.put("value_sources", vs);
        return cols;
    }

    private static boolean near(int p, int q) {
        int dr = ((p >> 16) & 0xFF) - ((q >> 16) & 0xFF);
        int dg = ((p >> 8) & 0xFF) - ((q >> 8) & 0xFF);
        int db = (p & 0xFF) - (q & 0xFF);
        return dr * dr + dg * dg + db * db < 30 * 30;
    }
}
