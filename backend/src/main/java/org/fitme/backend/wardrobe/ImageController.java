package org.fitme.backend.wardrobe;

import java.time.Duration;
import org.fitme.backend.auth.AuthUser;
import org.fitme.backend.common.ApiException;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/** 옷 사진은 주인만 본다(공유 링크에는 사진 대신 템플릿만 간다, result-sharing.md 5장). */
@RestController
public class ImageController {

    private final ImageStore images;

    public ImageController(ImageStore images) {
        this.images = images;
    }

    @GetMapping("/api/images/{owner}/{file}")
    ResponseEntity<byte[]> image(@AuthenticationPrincipal AuthUser me, @PathVariable String owner, @PathVariable String file) {
        if (!owner.equals(me.userId().toString()) || !file.matches("^[0-9a-f-]{36}\\.(png|jpeg|webp)$"))
            throw ApiException.notFound("사진을 찾을 수 없어요");
        byte[] bytes = images.read(owner + "/" + file);
        if (bytes == null) throw ApiException.notFound("사진을 찾을 수 없어요");
        MediaType type = file.endsWith(".png") ? MediaType.IMAGE_PNG
                : file.endsWith(".webp") ? MediaType.parseMediaType("image/webp") : MediaType.IMAGE_JPEG;
        return ResponseEntity.ok().contentType(type).cacheControl(CacheControl.maxAge(Duration.ofDays(30)).cachePrivate()).body(bytes);
    }
}
