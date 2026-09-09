package com.restaurantqr.platform.modules.order.controller;

import com.restaurantqr.platform.common.ApiResponse;
import com.restaurantqr.platform.modules.order.dto.OrderResponse;
import com.restaurantqr.platform.modules.order.service.OrderService;
import com.restaurantqr.platform.security.JwtUserDetails;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/orders")
@RequiredArgsConstructor
public class ChefOrderController {

    private final OrderService orderService;

    @GetMapping
    @PreAuthorize("hasAnyRole('RESTAURANT_OWNER','MANAGER','STAFF')")
    public ResponseEntity<ApiResponse<List<OrderResponse>>> getOrders(
            @AuthenticationPrincipal JwtUserDetails userDetails) {
        Long rId = userDetails.getRestaurantId();
        return ResponseEntity.ok(
            ApiResponse.success(orderService.getRestaurantOrders(rId)));
    }

    @GetMapping("/active")
    @PreAuthorize("hasAnyRole('RESTAURANT_OWNER','MANAGER','STAFF')")
    public ResponseEntity<ApiResponse<List<OrderResponse>>> getActiveOrders(
            @AuthenticationPrincipal JwtUserDetails userDetails) {
        Long rId = userDetails.getRestaurantId();
        return ResponseEntity.ok(
            ApiResponse.success(orderService.getActiveOrders(rId)));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('RESTAURANT_OWNER','MANAGER','STAFF')")
    public ResponseEntity<ApiResponse<OrderResponse>> updateStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {
        String status = body.get("status");
        return ResponseEntity.ok(
            ApiResponse.success("Status updated", orderService.updateStatus(id, status)));
    }
}
